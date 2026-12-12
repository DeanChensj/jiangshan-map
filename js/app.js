/**
 * Historical Atlas Controller (ES6 Class Architecture)
 */
(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const RAD_TO_DEG = 180 / Math.PI;
  const DEG_TO_RAD = Math.PI / 180;
  const APP_SCRIPT_EL =
    typeof document !== 'undefined' && document
      ? document.currentScript ||
        (typeof document.getElementById === 'function'
          ? document.getElementById('atlas-app-script')
          : null)
      : null;
  const RING_BBOX_WEAK = new WeakMap();
  const SHAPE_BBOX_WEAK = new WeakMap();
  const SHAPE_SIG_WEAK = new WeakMap();
  const PREF_BOUNDARY_MESH_CACHE = new WeakMap();
  const setSvgAttribute = (node, name, value) => {
    const text = String(value);
    if (node.getAttribute(name) !== text) node.setAttribute(name, text);
  };
  // Regime prefixes carried by era-span names, e.g. '北魏正光' = '北魏' + era '正光'.
  const ERA_DYNASTY_PREFIXES = [
    '南朝宋', '南朝齐', '南朝梁', '南朝陈', '西汉', '东汉', '新莽', '西晋', '东晋',
    '北魏', '东魏', '西魏', '北齐', '北周', '西梁', '武周', '后梁', '后唐', '后晋', '后汉', '后周',
    '北宋', '南宋', '蜀汉', '西夏', '后金', '周', '秦', '汉', '魏', '吴', '晋', '宋', '齐', '梁', '陈', '隋', '唐', '辽', '金', '元', '明', '清',
  ];
  const ERA_CHAR_PINYIN = {
    威: 'wei', 烈: 'lie', 王: 'wang', 安: 'an', 显: 'xian', 慎: 'shen', 靓: 'jing', 赧: 'nan', 昭: 'zhao', 襄: 'xiang',
    孝: 'xiao', 文: 'wen', 庄: 'zhuang', 政: 'zheng', 始: 'shi', 皇: 'huang', 二: 'er', 世: 'shi', 高: 'gao', 帝: 'di',
    惠: 'hui', 后: 'hou', 前: 'qian', 元: 'yuan', 景: 'jing', 中: 'zhong', 建: 'jian', 光: 'guang', 朔: 'shuo', 狩: 'shou',
    鼎: 'ding', 封: 'feng', 太: 'tai', 初: 'chu', 天: 'tian', 汉: 'han', 征: 'zheng', 和: 'he', 凤: 'feng', 平: 'ping',
    本: 'ben', 地: 'di', 节: 'jie', 康: 'kang', 神: 'shen', 爵: 'jue', 五: 'wu', 甘: 'gan', 露: 'lu', 黄: 'huang',
    龙: 'long', 永: 'yong', 竟: 'jing', 宁: 'ning', 河: 'he', 阳: 'yang', 鸿: 'hong', 嘉: 'jia', 延: 'yan', 绥: 'sui',
    寿: 'shou', 居: 'ju', 摄: 'she', 新: 'xin', 莽: 'mang', 国: 'guo', 更: 'geng', 武: 'wu', 章: 'zhang', 兴: 'xing',
    憙: 'xi', 熹: 'xi', 青: 'qing', 正: 'zheng', 咸: 'xian', 熙: 'xi', 泰: 'tai', 昌: 'chang', 升: 'sheng', 隆: 'long',
    义: 'yi', 南: 'nan', 朝: 'chao', 宋: 'song', 大: 'da', 明: 'ming', 豫: 'yu', 徽: 'hui', 昇: 'sheng', 齐: 'qi',
    梁: 'liang', 监: 'jian', 普: 'pu', 通: 'tong', 同: 'tong', 清: 'qing', 宝: 'bao', 承: 'cheng', 圣: 'sheng', 绍: 'shao',
    陈: 'chen', 定: 'ding', 开: 'kai', 仁: 'ren', 业: 'ye', 德: 'de', 贞: 'zhen', 观: 'guan', 庆: 'qing', 麟: 'lin',
    乾: 'qian', 总: 'zong', 亨: 'heng', 上: 'shang', 仪: 'yi', 调: 'tiao', 耀: 'yao', 淳: 'chun', 弘: 'hong', 道: 'dao',
    嗣: 'si', 垂: 'chui', 拱: 'gong', 授: 'shou', 长: 'chang', 载: 'zai', 册: 'ce', 万: 'wan', 岁: 'sui', 功: 'gong',
    历: 'li', 久: 'jiu', 视: 'shi', 云: 'yun', 极: 'ji', 至: 'zhi', 应: 'ying', 广: 'guang', 成: 'cheng', 会: 'hui',
    符: 'fu', 启: 'qi', 纪: 'ji', 顺: 'shun', 福: 'fu', 化: 'hua', 复: 'fu', 祐: 'you', 运: 'yun', 雍: 'yong',
    端: 'duan', 祥: 'xiang', 禧: 'xi', 治: 'zhi', 丰: 'feng', 靖: 'jing', 崇: 'chong', 重: 'chong', 宣: 'xuan', 炎: 'yan',
    统: 'tong', 洪: 'hong', 乐: 'le', 祯: 'zhen', 绪: 'xu', 民: 'min', 禾: 'he', 赤: 'chi', 乌: 'wu', 衡: 'heng',
    凰: 'huang', 玺: 'xi', 登: 'deng', 赐: 'ci', 瑞: 'rui', 常: 'chang', 䴥: 'lu', 真: 'zhen', 君: 'jun', 龟: 'gui',
    象: 'xiang', 废: 'fei', 恭: 'gong', 保: 'bao', 闵: 'min', 西: 'xi', 赞: 'zan', 禄: 'lu', 收: 'shou', 辅: 'fu',
    眷: 'juan', 礼: 'li', 法: 'fa', 祚: 'zuo', 奲: 'da', 都: 'du', 盛: 'sheng', 人: 'ren',
    祖: 'zu', 宗: 'zong', 睿: 'rui', 乃: 'nai', 马: 'ma', 海: 'hai', 迷: 'mi', 失: 'shi', 宪: 'xian', 命: 'ming', 聪: 'cong',
  };
  // Timeline autoplay is event-driven: the playhead jumps from one node to the next (every
  // milestone year plus every territory-snapshot boundary) instead of crawling through the
  // ~1,950 calendar years where nothing changes. An ordinary event stays up long enough to
  // read its headline; a node that redraws the map (isMapChange, dynasty opening, snapshot
  // switch) holds longer so the border diff can be seen. Playback speed scales the tick.
  const AUTOPLAY_TICK_MS = 280;
  const AUTOPLAY_EVENT_TICKS = 4;
  const AUTOPLAY_MAP_CHANGE_TICKS = 10;
  const PERSON_AUTOPLAY_STEP_MS = 2600;
  const PLAY_SPEED_STEPS = [1, 2, 4, 0.5];

  function scrubberEdgeDirection(x, rect, margin = 48) {
    return x < rect.left + margin ? -1 : x > rect.left + rect.width - margin ? 1 : 0;
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  class MercatorProjector {
    constructor(width, height, bounds) {
      this.width = width;
      this.height = height;
      this.bounds = bounds;
      const spanLng = bounds.east - bounds.west;
      const spanLat = (this._latToMerc(bounds.north) - this._latToMerc(bounds.south)) * RAD_TO_DEG;
      this.scale = Math.min(width / spanLng, height / spanLat);
      this.padX = (width - spanLng * this.scale) * 0.5;
      this.padY = (height - spanLat * this.scale) * 0.5;
      this.northMerc = this._latToMerc(bounds.north);
    }

    _latToMerc(lat) {
      const clamped = Math.max(-85, Math.min(85, lat));
      return Math.log(Math.tan(Math.PI * 0.25 + (clamped * DEG_TO_RAD) * 0.5));
    }

    toScreen(lng, lat) {
      const x = (lng - this.bounds.west) * this.scale + this.padX;
      const y = (this.northMerc - this._latToMerc(lat)) * RAD_TO_DEG * this.scale + this.padY;
      return [x, y];
    }

    toGeo(x, y) {
      const lng = (x - this.padX) / this.scale + this.bounds.west;
      const merc = this.northMerc - (y - this.padY) / (this.scale * RAD_TO_DEG);
      const lat = (2 * Math.atan(Math.exp(merc)) - Math.PI * 0.5) * RAD_TO_DEG;
      return [lng, lat];
    }

    greatCircleKm(coordA, coordB) {
      const dLat = (coordB[1] - coordA[1]) * DEG_TO_RAD;
      const dLng = (coordB[0] - coordA[0]) * DEG_TO_RAD;
      const a =
        Math.sin(dLat * 0.5) ** 2 +
        Math.cos(coordA[1] * DEG_TO_RAD) *
          Math.cos(coordB[1] * DEG_TO_RAD) *
          Math.sin(dLng * 0.5) ** 2;
      return 12742 * Math.asin(Math.sqrt(a));
    }

    ringToSvgPath(ring) {
      let out = '';
      for (let i = 0; i < ring.length; i++) {
        const [px, py] = this.toScreen(ring[i][0], ring[i][1]);
        out += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
      }
      return out ? out + 'Z' : '';
    }

    smoothRingToSvgPath(ring) {
      if (!ring || ring.length < 3) return '';
      let n = ring.length;
      if (
        n > 3 &&
        Math.abs(ring[0][0] - ring[n - 1][0]) < 1e-6 &&
        Math.abs(ring[0][1] - ring[n - 1][1]) < 1e-6
      ) {
        n--;
      }
      if (n < 3) return this.ringToSvgPath(ring);

      const pts = new Array(n);
      for (let i = 0; i < n; i++) {
        pts[i] = this.toScreen(ring[i][0], ring[i][1]);
      }

      const sx = new Float64Array(n);
      const sy = new Float64Array(n);
      const ex = new Float64Array(n);
      const ey = new Float64Array(n);
      const curved = new Uint8Array(n);

      for (let i = 0; i < n; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % n];
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        const len = Math.hypot(dx, dy);
        if (len >= 1.6) {
          const t = Math.min(0.28, 4.2 / len);
          sx[i] = p0[0] + dx * t;
          sy[i] = p0[1] + dy * t;
          ex[i] = p1[0] - dx * t;
          ey[i] = p1[1] - dy * t;
          curved[i] = 1;
        } else {
          sx[i] = p0[0];
          sy[i] = p0[1];
          ex[i] = p1[0];
          ey[i] = p1[1];
        }
      }

      let out = `M${sx[0].toFixed(1)} ${sy[0].toFixed(1)}`;
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        if (curved[i]) {
          out += `L${ex[i].toFixed(1)} ${ey[i].toFixed(1)}`;
        }
        const vx = pts[next][0];
        const vy = pts[next][1];
        if (curved[i] && curved[next]) {
          out += `Q${vx.toFixed(1)} ${vy.toFixed(1)} ${sx[next].toFixed(1)} ${sy[next].toFixed(1)}`;
        } else {
          out += `L${sx[next].toFixed(1)} ${sy[next].toFixed(1)}`;
        }
      }
      return out + 'Z';
    }

    _orientRing(ring, isHole = false) {
      if (!ring || ring.length < 3) return ring;
      let area2 = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        area2 += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
      }
      if (area2 === 0) return ring;
      const wantPositive = !isHole;
      if ((area2 > 0) !== wantPositive) {
        return ring.slice().reverse();
      }
      return ring;
    }

    multiRingsToSvgPath(polygons) {
      return polygons
        .map((poly) =>
          poly.map((r, idx) => this.ringToSvgPath(this._orientRing(r, idx > 0))).join('')
        )
        .join('');
    }

    shapeToSvgPath(shapeObj, smooth = true) {
      if (!shapeObj) return '';
      const cacheKey = smooth ? '_svgPathSmooth' : '_svgPath';
      if (shapeObj[cacheKey] !== undefined) return shapeObj[cacheKey];
      const fn = (r, idx) => {
        const oriented = this._orientRing(r, idx > 0);
        return smooth ? this.smoothRingToSvgPath(oriented) : this.ringToSvgPath(oriented);
      };
      let d = '';
      if (shapeObj.type === 'Polygon') {
        d = shapeObj.coordinates.map((r, idx) => fn(r, idx)).join('');
      } else if (shapeObj.type === 'MultiPolygon') {
        d = shapeObj.coordinates.map((poly) => poly.map((r, idx) => fn(r, idx)).join('')).join('');
      }
      Object.defineProperty(shapeObj, cacheKey, {
        value: d,
        writable: true,
        enumerable: false,
        configurable: true,
      });
      return d;
    }

    static pointInRing(lng, lat, ring) {
      if (!ring || ring.length < 3) return false;
      let bbox = RING_BBOX_WEAK.get(ring);
      if (!bbox) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < ring.length; i++) {
          const x = ring[i][0];
          const y = ring[i][1];
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        bbox = [minX, minY, maxX, maxY];
        RING_BBOX_WEAK.set(ring, bbox);
      }
      if (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3]) {
        return false;
      }
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi) {
          inside = !inside;
        }
      }
      return inside;
    }

    static pointInPolygonRings(lng, lat, rings) {
      if (!rings || !rings.length || !MercatorProjector.pointInRing(lng, lat, rings[0])) {
        return false;
      }
      for (let k = 1; k < rings.length; k++) {
        if (MercatorProjector.pointInRing(lng, lat, rings[k])) return false;
      }
      return true;
    }

    static pointInShape(lng, lat, shapeObj) {
      if (!shapeObj) return false;
      if (shapeObj.type === 'Polygon') {
        return MercatorProjector.pointInPolygonRings(lng, lat, shapeObj.coordinates);
      }
      if (shapeObj.type === 'MultiPolygon') {
        const polys = shapeObj.coordinates;
        if (!polys || !polys.length) return false;
        if (polys.length === 1) {
          return MercatorProjector.pointInPolygonRings(lng, lat, polys[0]);
        }
        let bbox = SHAPE_BBOX_WEAK.get(shapeObj);
        if (!bbox) {
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (let pIdx = 0; pIdx < polys.length; pIdx++) {
            const ring = polys[pIdx] && polys[pIdx][0];
            if (!ring || ring.length < 3) continue;
            let rb = RING_BBOX_WEAK.get(ring);
            if (!rb) {
              let rMinX = Infinity;
              let rMinY = Infinity;
              let rMaxX = -Infinity;
              let rMaxY = -Infinity;
              for (let i = 0; i < ring.length; i++) {
                const x = ring[i][0];
                const y = ring[i][1];
                if (x < rMinX) rMinX = x;
                if (x > rMaxX) rMaxX = x;
                if (y < rMinY) rMinY = y;
                if (y > rMaxY) rMaxY = y;
              }
              rb = [rMinX, rMinY, rMaxX, rMaxY];
              RING_BBOX_WEAK.set(ring, rb);
            }
            if (rb[0] < minX) minX = rb[0];
            if (rb[1] < minY) minY = rb[1];
            if (rb[2] > maxX) maxX = rb[2];
            if (rb[3] > maxY) maxY = rb[3];
          }
          bbox = [minX, minY, maxX, maxY];
          SHAPE_BBOX_WEAK.set(shapeObj, bbox);
        }
        if (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3]) {
          return false;
        }
        for (let pIdx = 0; pIdx < polys.length; pIdx++) {
          if (MercatorProjector.pointInPolygonRings(lng, lat, polys[pIdx])) return true;
        }
        return false;
      }
      return false;
    }
  }

  const SVG_ICONS = {
    pin: '<svg class="ico-svg" viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M8 1.5a4.4 4.4 0 0 0-4.4 4.4c0 3.2 4.4 8.6 4.4 8.6s4.4-5.4 4.4-8.6A4.4 4.4 0 0 0 8 1.5zm0 6a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2z" fill="currentColor"/></svg>',
    mapChange:
      '<svg class="ico-svg ev-map-svg" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M1.8 3.6L5.8 2l4.4 1.8L14.2 2v10.4l-4 1.6-4.4-1.8-4 1.6V3.6zm4 .2v8.6m4.4-6.8v8.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    play: '<svg class="ico-svg" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><polygon points="4.5,2.8 13.2,8 4.5,13.2" fill="currentColor"/></svg>',
    pause:
      '<svg class="ico-svg" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3.8" y="3" width="3" height="10" rx="0.8" fill="currentColor"/><rect x="9.2" y="3" width="3" height="10" rx="0.8" fill="currentColor"/></svg>',
    arrowLeft:
      '<svg class="ico-svg" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M13 8H3.5M7.5 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    arrowRight:
      '<svg class="ico-svg" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    expand:
      '<svg class="ico-svg" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5L8.8 7.2M6.5 13.5h-4v-4M2.5 13.5l4.7-4.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    collapse:
      '<svg class="ico-svg" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M13.5 6.5h-4v-4M9.5 6.5l4.5-4.5M2.5 9.5h4v4M6.5 9.5L2 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    refresh:
      '<svg class="ico-svg" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M12.6 6.2A5 5 0 1 0 13 9.6M12.8 3.2v3.1H9.7" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  class HistoricalAtlasController {
    constructor() {
      this.dynasties = window.DYNASTY_DATA || [];
      this.provinces = window.PROVINCE_OUTLINES || [];
      this.corridors = window.CORRIDOR_DATA || [];
      this.snapshots = window.ATLAS_SNAPSHOTS || {};
      this._fullSnapshotsLoaded = Boolean(
        window.ATLAS_FULL_SNAPSHOTS_LOADED || (this.snapshots && this.snapshots.s_prc)
      );
      this._fullSnapshotsPromise = null;
      this._enLocalePromise = null;
      this._loreDetailLoaded = Boolean(
        window.ATLAS_LORE_DETAIL_LOADED ||
          (window.ATLAS_LORE_DATA &&
            Array.isArray(window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS) &&
            window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS.length > 0)
      );
      this._loreDetailPromise = null;
      this._hydrateSnapshots();

      this._setEnglishLocale(window.EN_LOCALE || {
        strings: {},
        dynasties: {},
        milestones: {},
        corridors: {},
        dict: {},
      });

      this.projector = new MercatorProjector(1000, 700, {
        west: 66,
        east: 142,
        south: 14,
        north: 55,
      });

      this.minYear = this.dynasties[0].fromYear;
      this.maxYear = this.dynasties[this.dynasties.length - 1].toYear;
      this.embed = this._parseEmbedParams(
        typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams()
      );
      if (this.embed) this._applyEmbedYearRange();
      this._initTimelineBands();

      this.defaultLocale = this._detectDefaultLocale();
      this.locale =
        this._parseLangParam(new URLSearchParams(location.search).get('lang')) ||
        this._readStoredLocale() ||
        this.defaultLocale;
      this.year = this.dynasties[0].focusYear;
      this.dynastyIdx = 0;
      this.activeSnapKey = null;
      this.activeSettlementMask = null;
      this.activeCorridorMask = null;
      this.activeCorridorFocus = null;
      this._hoverCorridorFocus = null;
      this.lastRenderedSnap = null;
      this.playing = false;
      this.playSpeed = 1;
      this.playInterval = null;
      this.playHoldTicks = 0;
      this.musicPlaying = false;
      this.musicTrackIdx = 0;
      this.musicAudio = null;
      this.terrainMode = true;
      this.hydroData = window.HYDRO_DATA || { rivers: [], lakes: [] };
      this.activeTrace = null;
      this.activePerson = null;
      this.activePersonEventIdx = -1;
      this.activeReturnPerson = null;
      this.personTimer = null;
      this._lastPersonPinZoom = 0;
      this.activeMilestone = null;
      this.activeCustomRoute = null;
      this.customRouteStopIdx = -1;
      this.challenge = null;
      this.paneCollapsed = false;
      this._paneAutoCollapsed = false;
      this._gestureMoved = false;
      this._gestureClicked = false;
      this._gestureGuideTimer = null;
      this.hasDismissedGestureGuide = false;
      this.ghostTimer = null;
      this._typoDirty = true;
      this._lastTypographyWidth = undefined;
      this._camRaf = null;
      this._cameraSettleTimer = null;
      this._cameraViewportRect = null;
      this._lastCameraViewBox = null;
      this._baseViewBoxCam = null;
      this._hoveredPrefEl = null;
      this._hoverRaf = null;
      this._pendingHoverEvent = null;
      this._deferredPrefectureSnap = null;
      this._prefShapesGroup = null;
      this._regOverlayGroup = null;
      this._renderedPrefecturesRef = null;
      this.dismissedCalloutIds = new Set();
      try {
        this.hasSeenTraceHint = localStorage.getItem('jiangshan_seen_trace_hint') === '1';
      } catch (_) {
        this.hasSeenTraceHint = false;
      }

      this.camera = this._getDefaultCamera();
      this.flyRaf = null;
      this.dragState = null;
      this.didPan = false;
      this.snapshotCache = {};

      this._bootInnerWidth =
        typeof window !== 'undefined' && typeof window.innerWidth === 'number'
          ? window.innerWidth
          : undefined;
      this._bindDom();
      this._runWithDeferredTypography(() => {
        this._applyCamera(true);
        this._buildTerrainRivers();
        this._buildModernProvinces();
        this._buildNeighborCountries();
        this._buildScrubberBands({ skipRefreshLabels: true });
        this._attachListeners();
        this.applyLocale({ fromBoot: true });

        // A ?year= link boots at that year, so the Warring States map is never drawn first.
        const linkedYear = this._linkedBootYear();
        const qBoot =
          typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
        const hasLocateBoot = Boolean(
          qBoot && (qBoot.has('place') || (qBoot.has('lng') && qBoot.has('lat')))
        );
        if (!hasLocateBoot) {
          this.jumpToYear(linkedYear !== null ? linkedYear : this.dynasties[0].focusYear);
          this._holdDeferredLoads();
        } else if (linkedYear !== null) {
          this.year = Math.max(this.minYear, Math.min(this.maxYear, Math.round(linkedYear)));
          if (this.year === 0) this.year = -1;
          this.dynastyIdx = this._findDynastyIndex(this.year);
        }
        this._bootDone = true;
        this._restoreFromQuery({ skipLinkedYearJump: linkedYear !== null && !hasLocateBoot });
        if (!this.grpSettlements.firstChild) {
          this.jumpToYear(this.year);
        }
        if (!this._deferredLoadsHeld) this._holdDeferredLoads();
        if (typeof document !== 'undefined' && document.documentElement) {
          document.documentElement.classList.remove('deeplink-boot');
        }
        if (this.embed) this._initEmbedChrome();
      });
      this._bootInnerWidth = undefined;

      if (!this._deferredLoadsHeld) this._releaseDeferredLoads();
    }

    // A deep link whose borders are still downloading holds back the relief image, the terrain
    // tiles and the lore bundles, so the snapshot bundle gets the bandwidth. Released as soon as
    // the borders are drawn (_renderPolitiesAndPrefectures), or after 6 s whatever happens.
    _holdDeferredLoads() {
      if (!this.svg || !this.svg.classList || !this.svg.classList.contains('is-awaiting-snapshot')) return;
      this._deferredLoadsHeld = true;
      this.svg.classList.add('is-terrain-pending');
      setTimeout(() => this._releaseDeferredLoads(), 6000);
    }

    _activateOptionalWebfonts() {
      if (typeof window === 'undefined' || typeof document === 'undefined' || !document.querySelectorAll) return;
      // Activate Google Fonts only after window.load (with media="print" onload="this.media='all'")
      // so unreachable font hosts never block first paint, DOMContentLoaded, or load.
      // Mainland China timezones route through the fonts.loli.net mirror since fonts.googleapis.com is TCP-blackholed.
      let tz = '';
      try {
        tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
      } catch (_) {}
      const useCnMirror = /^asia\/(shanghai|chongqing|chungking|harbin|urumqi|kashgar)$/.test(tz);
      const run = () => {
        document.querySelectorAll('link[data-font-href]').forEach((lnk) => {
          let url = lnk.getAttribute('data-font-href');
          if (!url || lnk.getAttribute('href')) return;
          if (useCnMirror) url = url.replace(/^https:\/\/fonts\.googleapis\.com\//, 'https://fonts.loli.net/');
          lnk.setAttribute('href', url);
        });
      };
      if (document.readyState === 'complete') setTimeout(run, 100);
      else if (typeof window.addEventListener === 'function') {
        window.addEventListener('load', () => setTimeout(run, 100), { once: true });
      }
    }

    _releaseDeferredLoads() {
      if (this._deferredLoadsReleased) return;
      this._deferredLoadsReleased = true;
      this._deferredLoadsHeld = false;
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      const relief = this._id('terrain-relief-img');
      const curHref = relief && relief.getAttribute('href');
      if (curHref) {
        this._usingMobileRelief = curHref.indexOf('terrain_relief_mobile') >= 0;
      }
      let backgroundWarmupStarted = false;
      const startBackgroundWarmup = () => {
        if (backgroundWarmupStarted) return;
        backgroundWarmupStarted = true;
        this._activateOptionalWebfonts();
        const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
        const constrainedLink = Boolean(
          conn && (conn.saveData || /(^|-)2g$|^3g$/.test(conn.effectiveType || ''))
        );
        // On 2G/3G or Data Saver, fetch heavy bundles only on-demand when the user switches eras or opens lore.
        if (constrainedLink) return;
        const scheduleIdle =
          typeof window.requestIdleCallback === 'function'
            ? (fn) => window.requestIdleCallback(fn, { timeout: 400 })
            : (fn) => setTimeout(fn, 120);
        scheduleIdle(() => {
          this._ensureGenealogy();
          this._ensurePerson();
          const snapsDone = this._fullSnapshotsLoaded
            ? Promise.resolve()
            : this._ensureFullSnapshots();
          snapsDone.then(() => {
            if (!this._isLoreDetailLoaded()) this._ensureLoreDetail();
            this._ensureNarrator();
          });
        });
      };
      const reliefShown = () => {
        if (this.svg && this.svg.classList) this.svg.classList.remove('is-terrain-pending');
        startBackgroundWarmup();
      };
      if (relief && !relief.getAttribute('href') && relief.getAttribute('data-href')) {
        const mobHref = this._isMobileViewport() && relief.getAttribute('data-href-mobile');
        this._usingMobileRelief = Boolean(mobHref);
        relief.addEventListener('load', reliefShown, { once: true });
        relief.addEventListener('error', reliefShown, { once: true });
        setTimeout(startBackgroundWarmup, 8000);
        relief.setAttribute('href', mobHref || relief.getAttribute('data-href'));
      } else if (relief && relief.getAttribute('href') && !(relief.dataset && relief.dataset.loaded === '1')) {
        if (this.svg && this.svg.classList) this.svg.classList.remove('is-terrain-pending');
        relief.addEventListener('load', startBackgroundWarmup, { once: true });
        relief.addEventListener('error', startBackgroundWarmup, { once: true });
        setTimeout(startBackgroundWarmup, 8000);
      } else {
        reliefShown();
      }
      this._updateTerrainTiles();
    }

    _hydrateSnapshots() {
      if (!this.snapshots) return;
      for (const k of Object.keys(this.snapshots)) {
        const s = this.snapshots[k];
        if (s && s.prefRef && (!s.prefectures || !s.prefectures.length) && this.snapshots[s.prefRef]) {
          s.prefectures = this.snapshots[s.prefRef].prefectures || [];
        }
        if (s && s.regionRef && (!s.regions || !s.regions.length) && this.snapshots[s.regionRef]) {
          s.regions = this.snapshots[s.regionRef].regions || [];
        }
      }
      if (
        this.snapshots.s_prc &&
        (!this.snapshots.s_prc.regions || !this.snapshots.s_prc.regions.length) &&
        this.provinces.length
      ) {
        const cityProvSet = new Set([
          '北京市',
          '天津市',
          '上海市',
          '重庆市',
          '香港特别行政区',
          '澳门特别行政区',
        ]);
        const provAnchors = {
          河北省: [115.55, 38.65],
          山西省: [112.15, 36.65],
          内蒙古自治区: [114.08, 44.33],
          辽宁省: [122.45, 41.15],
          吉林省: [126.55, 43.45],
          黑龙江省: [128.1, 47.65],
          江苏省: [119.55, 33.15],
          浙江省: [120.05, 29.05],
          安徽省: [117.15, 32.95],
          福建省: [117.95, 26.05],
          江西省: [115.65, 27.35],
          山东省: [118.45, 36.25],
          河南省: [113.55, 33.65],
          湖北省: [112.15, 31.15],
          湖南省: [111.55, 27.45],
          广东省: [114.55, 23.95],
          广西壮族自治区: [108.85, 24.05],
          海南省: [109.7, 19.15],
          四川省: [102.35, 30.75],
          贵州省: [107.55, 27.25],
          云南省: [101.25, 24.75],
          西藏自治区: [88.39, 31.56],
          陕西省: [108.95, 35.65],
          甘肃省: [100.45, 38.95],
          青海省: [96.15, 35.55],
          宁夏回族自治区: [106.05, 37.25],
          新疆维吾尔自治区: [85.15, 41.35],
          台湾省: [120.95, 23.65],
        };
        this.snapshots.s_prc.regions = this.provinces
          .filter((prov) => !String(prov.code).includes('_JD'))
          .map((prov) => {
            const shortTitle = prov.title.replace(
              /(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/,
              ''
            );
            return {
              title: shortTitle,
              fullTitle: prov.title,
              category: '',
              anchor: cityProvSet.has(prov.title) ? null : provAnchors[prov.title] || prov.hub,
              shape: { type: 'MultiPolygon', coordinates: prov.rings },
            };
          });
        Object.defineProperty(this.snapshots.s_prc, '_skipRegionBoundaryStroke', {
          value: true,
          writable: true,
          enumerable: false,
          configurable: true,
        });
      }
    }

    _loadScriptOnce(src) {
      if (typeof document === 'undefined' || !document.head) return Promise.resolve();
      return new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => {
          if (typeof s.remove === 'function') s.remove();
          resolve();
        };
        document.head.appendChild(s);
      });
    }

    _lazyAssetUrl(relPath, datasetKey) {
      const scriptEl =
        APP_SCRIPT_EL ||
        (typeof document !== 'undefined' &&
        document &&
        typeof document.getElementById === 'function'
          ? document.getElementById('atlas-app-script')
          : null);
      const v =
        (scriptEl && scriptEl.dataset && scriptEl.dataset[datasetKey]) ||
        (typeof window !== 'undefined' &&
          window.ATLAS_ASSET_VERSIONS &&
          window.ATLAS_ASSET_VERSIONS[datasetKey]) ||
        '';
      return v ? `${relPath}?v=${encodeURIComponent(v)}` : relPath;
    }

    _ensureFullSnapshots() {
      if (this._fullSnapshotsLoaded) return Promise.resolve(this.snapshots);
      if (
        window.ATLAS_FULL_SNAPSHOTS_LOADED ||
        (window.ATLAS_SNAPSHOTS && window.ATLAS_SNAPSHOTS.s_prc)
      ) {
        this.snapshots = window.ATLAS_SNAPSHOTS;
        this._hydrateSnapshots();
        this._fullSnapshotsLoaded = true;
        return Promise.resolve(this.snapshots);
      }
      if (!this._fullSnapshotsPromise) {
        this._fullSnapshotsPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_snapshots.js', 'vSnapshots')
        ).then(() => {
          const loaded = Boolean(
            typeof window !== 'undefined' &&
              (window.ATLAS_FULL_SNAPSHOTS_LOADED ||
                (window.ATLAS_SNAPSHOTS && window.ATLAS_SNAPSHOTS.s_prc))
          );
          if (!loaded) {
            this._fullSnapshotsPromise = null;
            return this.snapshots;
          }
          this.snapshots = window.ATLAS_SNAPSHOTS || this.snapshots;
          this._hydrateSnapshots();
          this._fullSnapshotsLoaded = true;
          this.snapshotCache = {};
          this.searchIndex = null;
          return this.snapshots;
        });
      }
      return this._fullSnapshotsPromise;
    }

    _dynastyKeyForSnap(snapKey) {
      if (!snapKey) return null;
      if (Array.isArray(this.dynasties)) {
        for (const d of this.dynasties) {
          if (Array.isArray(d.phases) && d.phases.some((p) => p && p.snap === snapKey)) {
            return d.key;
          }
        }
      }
      const m = String(snapKey).match(/^s_([a-z]+)/);
      return m ? m[1] : null;
    }

    _ensureDynastySnapshots(dynastyKey, expectedSnapKey = null) {
      if (!dynastyKey || dynastyKey === 'prc' || this._fullSnapshotsLoaded) {
        return Promise.resolve(this.snapshots);
      }
      if (!this._loadedDynastyChunks) this._loadedDynastyChunks = new Set();
      if (!this._dynastyChunkPromises) this._dynastyChunkPromises = {};
      if (
        this._loadedDynastyChunks.has(dynastyKey) &&
        (!expectedSnapKey || (this.snapshots && this.snapshots[expectedSnapKey]))
      ) {
        return Promise.resolve(this.snapshots);
      }
      if (!this._dynastyChunkPromises[dynastyKey]) {
        this._dynastyChunkPromises[dynastyKey] = this._loadScriptOnce(
          this._lazyAssetUrl(`js/snapshots/${dynastyKey}.js`, 'vSnapshots')
        ).then(() => {
          const snaps = typeof window !== 'undefined' ? window.ATLAS_SNAPSHOTS : null;
          const prefix = `s_${dynastyKey}`;
          const loaded = Boolean(
            snaps &&
              (window.ATLAS_FULL_SNAPSHOTS_LOADED ||
                (expectedSnapKey
                  ? snaps[expectedSnapKey]
                  : Object.keys(snaps).some(
                      (k) =>
                        k.startsWith(prefix) &&
                        (dynastyKey !== 'zhanguo' || k !== 's_zhanguo_a')
                    )))
          );
          if (!loaded) {
            delete this._dynastyChunkPromises[dynastyKey];
            return this.snapshots;
          }
          this.snapshots = snaps;
          this._hydrateSnapshots();
          this._loadedDynastyChunks.add(dynastyKey);
          this.snapshotCache = {};
          return this.snapshots;
        });
      }
      return this._dynastyChunkPromises[dynastyKey];
    }

    _ensureEnglishLocale() {
      if (
        window.EN_LOCALE &&
        window.EN_LOCALE.dict &&
        Object.keys(window.EN_LOCALE.dict).length > 0
      ) {
        this._setEnglishLocale(window.EN_LOCALE);
        return Promise.resolve(this.enLocale);
      }
      if (!this._enLocalePromise) {
        this._enLocalePromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/i18n_dict.js', 'vI18n')
        ).then(() => {
          if (
            window.EN_LOCALE &&
            window.EN_LOCALE.dict &&
            Object.keys(window.EN_LOCALE.dict).length > 0
          ) {
            this._setEnglishLocale(window.EN_LOCALE);
            this.searchIndex = null;
          } else {
            this._enLocalePromise = null;
          }
          return this.enLocale;
        });
      }
      return this._enLocalePromise;
    }

    _ensureEventPinyin() {
      if (window.ATLAS_EVENT_PINYIN) return Promise.resolve(true);
      if (!this._eventPinyinPromise) {
        this._eventPinyinPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/event_pinyin.js', 'vPinyin')
        ).then(() => {
          if (window.ATLAS_EVENT_PINYIN) {
            this.searchIndex = null;
            return true;
          }
          this._eventPinyinPromise = null;
          return false;
        });
      }
      return this._eventPinyinPromise;
    }

    _hasZhHant() {
      return Boolean(
        typeof window !== 'undefined' &&
          window.ZH_HANT_CONV &&
          typeof window.ZH_HANT_CONV.toHant === 'function' &&
          typeof window.ZH_HANT_CONV.toHans === 'function'
      );
    }

    _ensureZhHant() {
      if (this._hasZhHant()) {
        return Promise.resolve(window.ZH_HANT_CONV);
      }
      if (!this._zhHantPromise) {
        this._zhHantPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/zh_hant.js', 'vHant')
        ).then(() => {
          if (this._hasZhHant()) {
            this.searchIndex = null;
            return window.ZH_HANT_CONV;
          }
          this._zhHantPromise = null;
          return null;
        });
      }
      return this._zhHantPromise;
    }

    // One promise per page: a failed load is not retried, so autoplay cannot keep appending tags.
    _ensureMilestoneSources() {
      if (typeof window === 'undefined') return Promise.resolve(null);
      if (window.ATLAS_MILESTONE_SOURCES) return Promise.resolve(window.ATLAS_MILESTONE_SOURCES);
      if (!this._milestoneSourcesPromise) {
        this._milestoneSourcesPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/milestone_sources.js', 'vSources')
        ).then(() => window.ATLAS_MILESTONE_SOURCES || null);
      }
      return this._milestoneSourcesPromise;
    }

    _isQuizLoaded() {
      return typeof this._buildChallengeDeck === 'function';
    }

    _ensureQuiz() {
      if (this._isQuizLoaded()) return Promise.resolve(true);
      if (!this._quizPromise) {
        this._quizPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_quiz.js', 'vQuiz')
        ).then(() => {
          if (this._isQuizLoaded()) return true;
          this._quizPromise = null;
          return false;
        });
      }
      return this._quizPromise;
    }

    _isEraQuizLoaded() {
      return typeof this.startEraChallenge === 'function';
    }

    _ensureEraQuiz() {
      if (this._isEraQuizLoaded()) return Promise.resolve(true);
      if (!this._eraQuizPromise) {
        this._eraQuizPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_quiz_era.js', 'vQuizEra')
        ).then(() => {
          if (this._isEraQuizLoaded()) return true;
          this._eraQuizPromise = null;
          return false;
        });
      }
      return this._eraQuizPromise;
    }

    _openChallenge(opts = {}) {
      if (this.activeCorridorFocus) this.clearCorridorFocus();
      if (typeof this.closeAnnotateBar === 'function') this.closeAnnotateBar();
      const needEra = Boolean(opts && opts.variant === 'era');
      if (
        this._isQuizLoaded() &&
        this._isGenealogyLoaded() &&
        (!needEra || this._isEraQuizLoaded())
      ) {
        this.startChallenge(opts);
        return Promise.resolve(true);
      }
      if (this._openingChallenge && this._challengeReadyPromise) return this._challengeReadyPromise;
      this._openingChallenge = true;
      const loads = [this._ensureQuiz(), this._ensureGenealogy()];
      if (needEra) loads.push(this._ensureEraQuiz());
      this._challengeReadyPromise = Promise.all(loads).then(
        ([quizOk, genOk, eraOk]) => {
          const ok = Boolean(quizOk && genOk && (!needEra || eraOk));
          this._openingChallenge = false;
          if (ok && !this.challenge && typeof this.startChallenge === 'function') {
            this.startChallenge(opts);
          }
          return ok;
        },
        (err) => {
          this._openingChallenge = false;
          throw err;
        }
      );
      return this._challengeReadyPromise;
    }

    _syncChallengeTriggerUi() {
      const btn = this._id('act-challenge');
      const full = this._id('lbl-challenge-full');
      const shortLbl = this._id('lbl-challenge-short');
      const active = Boolean(this.challenge);
      const isEn = this.locale === 'en';
      if (btn) {
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.title = active
          ? isEn
            ? 'Quiz active · Click to exit'
            : this._zh('挑战进行中 · 点击退出')
          : isEn
            ? 'Map Quizzes · Pinpoint & Era Guess'
            : this._zh('舆图小试 · 古地名寻址 / 看图断代');
      }
      if (full) {
        full.textContent = isEn ? 'Quiz' : this._zh('舆图小试');
      }
      if (shortLbl) {
        shortLbl.textContent = isEn ? 'Quiz' : this._zh('小试');
      }
    }

    _isNarratorLoaded() {
      return typeof this.speakCurrentState === 'function';
    }

    _ensureNarrator() {
      if (this._isNarratorLoaded()) return Promise.resolve(true);
      if (!this._narratorPromise) {
        this._narratorPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_narrator.js', 'vNarrator')
        ).then(() => {
          if (this._isNarratorLoaded()) {
            if (typeof this._probeNarratorSupport === 'function') this._probeNarratorSupport();
            return true;
          }
          this._narratorPromise = null;
          return false;
        });
      }
      return this._narratorPromise;
    }

    _isPersonLoaded() {
      return typeof this.openPersonChronicle === 'function';
    }

    _ensurePerson() {
      if (this._isPersonLoaded()) return Promise.resolve(true);
      if (!this._personPromise) {
        this._personPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_person.js', 'vPerson')
        ).then(() => {
          if (this._isPersonLoaded()) return true;
          this._personPromise = null;
          return false;
        });
      }
      return this._personPromise;
    }

    _isFeedbackLoaded() {
      return typeof this.openFeedbackModal === 'function';
    }

    _ensureFeedback() {
      if (this._isFeedbackLoaded()) return Promise.resolve(true);
      if (!this._feedbackPromise) {
        this._feedbackPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_feedback.js', 'vFeedback')
        ).then(() => {
          if (this._isFeedbackLoaded()) return true;
          this._feedbackPromise = null;
          return false;
        });
      }
      return this._feedbackPromise;
    }

    _openFeedback(tab = 'comment') {
      if (this._isFeedbackLoaded()) {
        this.openFeedbackModal(tab);
        return Promise.resolve(true);
      }
      return this._ensureFeedback().then((ok) => {
        if (ok && typeof this.openFeedbackModal === 'function') {
          this.openFeedbackModal(tab);
          return true;
        }
        return false;
      });
    }

    _isAnnotateLoaded() {
      return typeof this.openAnnotateBar === 'function';
    }

    _ensureAnnotate() {
      if (this._isAnnotateLoaded()) return Promise.resolve(true);
      if (!this._annotatePromise) {
        this._annotatePromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_annotate.js', 'vAnnotate')
        ).then(() => {
          if (this._isAnnotateLoaded()) return true;
          this._annotatePromise = null;
          return false;
        });
      }
      return this._annotatePromise;
    }

    _openAnnotate() {
      if (this._isAnnotateLoaded()) {
        this.openAnnotateBar();
        return Promise.resolve(true);
      }
      return this._ensureAnnotate().then((ok) => {
        if (ok && typeof this.openAnnotateBar === 'function') {
          this.openAnnotateBar();
          return true;
        }
        return false;
      });
    }

    _syncAnnotateTriggerUi() {
      const btn = this._id('act-annotate');
      const lbl = this._id('lbl-annotate-btn');
      const active = Boolean(this._annot && this._annot.open);
      const isEn = this.locale === 'en';
      if (btn) {
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.title = active
          ? isEn
            ? 'Annotation toolbar open · Click to close'
            : this._zh('标注工具栏已展开 · 点击收起')
          : isEn
            ? 'Desktop Annotate · Brush & Markers'
            : this._zh('桌面标注 · 画笔与标记');
      }
      if (lbl) {
        lbl.textContent = isEn ? 'Annotate' : this._zh('标注');
      }
    }

    _openPerson(personOrQuery, initialIdx = -1) {
      if (this.activeCorridorFocus) this.clearCorridorFocus();
      if (this._isPersonLoaded() && this._isApiLoaded()) {
        this._clearLazyRetryListener();
        return this.openPersonChronicle(personOrQuery, initialIdx);
      }
      return Promise.all([this._ensurePerson(), this._ensureApi()]).then(([ok]) => {
        if (ok && this._isPersonLoaded()) {
          this._clearLazyRetryListener();
          return this.openPersonChronicle(personOrQuery, initialIdx);
        }
        this._showLazyLoadFailure('person', () => this._openPerson(personOrQuery, initialIdx));
        return false;
      });
    }

    _openJourney(journeyKey, stopIdx = -1) {
      if (this.activeCorridorFocus) this.clearCorridorFocus();
      if (this._isPersonLoaded() && this._isApiLoaded()) {
        this._clearLazyRetryListener();
        return this.openJourneyAsPerson(journeyKey, stopIdx);
      }
      return Promise.all([this._ensurePerson(), this._ensureApi()]).then(([ok]) => {
        if (ok && this._isPersonLoaded()) {
          this._clearLazyRetryListener();
          return this.openJourneyAsPerson(journeyKey, stopIdx);
        }
        this._showLazyLoadFailure('person', () => this._openJourney(journeyKey, stopIdx));
        return false;
      });
    }

    _isApiLoaded() {
      return (
        typeof this.locate === 'function' &&
        typeof this.resolvePlace === 'function' &&
        typeof this.inspect === 'function'
      );
    }

    _ensureApi() {
      if (this._isApiLoaded()) return Promise.resolve(true);
      if (!this._apiPromise) {
        this._apiPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_api.js', 'vApi')
        ).then(() => {
          if (this._isApiLoaded()) return true;
          this._apiPromise = null;
          return false;
        });
      }
      return this._apiPromise;
    }

    _isGenealogyLoaded() {
      return typeof this.openGenealogyAt === 'function';
    }

    _ensureGenealogy() {
      if (this._isGenealogyLoaded()) return Promise.resolve(true);
      if (!this._genealogyPromise) {
        this._genealogyPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/atlas_genealogy.js', 'vGenealogy')
        ).then(() => {
          if (this._isGenealogyLoaded()) return true;
          this._genealogyPromise = null;
          return false;
        });
      }
      return this._genealogyPromise;
    }

    _openGenealogy(lng, lat, customLabel = null, opts = {}) {
      if (this._isGenealogyLoaded()) {
        this._clearLazyRetryListener();
        return this.openGenealogyAt(lng, lat, customLabel, opts);
      }
      return this._ensureGenealogy().then((ok) => {
        if (ok && this._isGenealogyLoaded()) {
          this._clearLazyRetryListener();
          return this.openGenealogyAt(lng, lat, customLabel, opts);
        }
        if (!(opts && opts.fromYearSync)) {
          this._showLazyLoadFailure('genealogy', () =>
            this._openGenealogy(lng, lat, customLabel, opts)
          );
        }
        return false;
      });
    }

    _clearLazyRetryListener() {
      if (
        this._lazyRetryHandler &&
        typeof window !== 'undefined' &&
        typeof window.removeEventListener === 'function'
      ) {
        window.removeEventListener('online', this._lazyRetryHandler);
      }
      this._lazyRetryHandler = null;
    }

    _showLazyLoadFailure(kind, retryFn) {
      const cardEl = this._id('genealogy-card');
      if (!cardEl) return;
      this._clearLazyRetryListener();
      const isEn = this.locale === 'en';
      const isPerson = kind === 'person';
      const kickerEl = this._id('txt-genealogy-kicker');
      if (kickerEl) {
        kickerEl.textContent = isEn
          ? isPerson ? 'Figure Chronicle' : 'Place Genealogy'
          : this._zh(isPerson ? '点人溯事 · 离线提示' : '点地溯源 · 离线提示');
      }
      const headEl = this._id('genealogy-heading');
      if (headEl) {
        headEl.textContent = isEn
          ? isPerson ? 'Figure data unavailable offline' : 'Place genealogy unavailable offline'
          : this._zh(isPerson ? '人物行迹暂未载入' : '地点沿革暂未载入');
      }
      const loreEl = this._id('genealogy-lore');
      if (loreEl) {
        loreEl.innerHTML = '';
        loreEl.classList.add('is-hidden');
      }
      const listEl = this._id('genealogy-timeline');
      if (listEl) listEl.innerHTML = '';
      const footEl = this._id('genealogy-foot');
      if (footEl) {
        footEl.innerHTML = '';
        footEl.classList.add('is-hidden');
      }
      const subEl = this._id('genealogy-sub');
      if (subEl) {
        const msg = isEn
          ? 'Network offline. Reconnect or retry loading.'
          : this._zh('网络已断开，暂未能拉取该模块；联网后将自动重试。');
        const btnTxt = isEn ? 'Retry' : this._zh('重试');
        subEl.innerHTML =
          `<span>${escHtml(msg)}</span>` +
          `<button type="button" class="gen-filter-pill" id="act-retry-lazy">${escHtml(btnTxt)}</button>`;
        const retryBtn = this._id('act-retry-lazy');
        if (retryBtn) {
          retryBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this._clearLazyRetryListener();
            retryFn();
          });
        }
      }
      cardEl.classList.remove('is-hidden');
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('has-active-genealogy');
      this._syncMobileOverlayState();
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        const onOnline = () => {
          this._clearLazyRetryListener();
          return retryFn();
        };
        this._lazyRetryHandler = onOnline;
        window.addEventListener('online', onOnline, { once: true });
      }
    }

    _isLoreDetailLoaded() {
      if (this._loreDetailLoaded) return true;
      if (
        typeof window !== 'undefined' &&
        (window.ATLAS_LORE_DETAIL_LOADED ||
          (window.ATLAS_LORE_DATA &&
            Array.isArray(window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS) &&
            window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS.length > 0))
      ) {
        this._loreDetailLoaded = true;
        return true;
      }
      return false;
    }

    _ensureLoreDetail() {
      if (this._isLoreDetailLoaded()) {
        return Promise.resolve((typeof window !== 'undefined' && window.ATLAS_LORE_DATA) || {});
      }
      if (!this._loreDetailPromise) {
        this._loreDetailPromise = this._loadScriptOnce(
          this._lazyAssetUrl('js/lore_detail.js', 'vLore')
        ).then(() => {
          const loaded = Boolean(
            typeof window !== 'undefined' &&
              (window.ATLAS_LORE_DETAIL_LOADED ||
                (window.ATLAS_LORE_DATA &&
                  Array.isArray(window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS) &&
                  window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS.length > 0))
          );
          if (!loaded) {
            this._loreDetailPromise = null;
            return (typeof window !== 'undefined' && window.ATLAS_LORE_DATA) || {};
          }
          this._loreDetailLoaded = true;
          this.searchIndex = null;
          this._showcasePoolCache = null;
          this._soloPersonEventsCache = null;
          this._milestonePersonTokensZh = null;
          this._milestonePersonTokensEn = null;
          this._extraEnTermMap = null;
          this._challengeBaseTiers = null;
          if (this.grpSettlements && typeof this.grpSettlements.querySelectorAll === 'function') {
            for (const el of this.grpSettlements.querySelectorAll('.settlement-node.is-pass')) {
              const pk = el.dataset && el.dataset.passKey;
              const pObj =
                pk &&
                (HistoricalAtlasController.STRATEGIC_PASSES || []).find((p) => p.key === pk);
              if (pObj) {
                el.dataset.chokepoint =
                  (this.locale === 'en' ? pObj.chokepointEn : this._zh(pObj.chokepointZh || '')) ||
                  '';
              }
            }
          }
          if (this.locale === 'en') {
            this._syncSeoDirectoryLocale();
          }
          return (typeof window !== 'undefined' && window.ATLAS_LORE_DATA) || {};
        });
      }
      return this._loreDetailPromise;
    }

    _syncMobileOverlayState() {
      const wb = this._id('workspace-body');
      if (wb && wb.classList) {
        wb.classList.toggle(
          'has-mobile-overlay',
          Boolean(
            this.activeCustomRoute || this.activeTrace || this.activePerson || this.challenge
          )
        );
      }
    }

    _syncImmersivePaneState() {
      const immersiveActive = Boolean(this.activePerson || this.challenge);
      if (immersiveActive) {
        if (!this.paneCollapsed) {
          this._paneAutoCollapsed = true;
          this.toggleChroniclePane(true);
        }
        if (this.mobileChronicleOpen) {
          this.toggleMobileChronicle(false);
        }
      } else if (this._paneAutoCollapsed) {
        this._paneAutoCollapsed = false;
        this.toggleChroniclePane(false);
      }
      this._syncMobileOverlayState();
    }

    _recordGestureMove() {
      if (!this._bootDone || this.hasDismissedGestureGuide) return;
      this._gestureMoved = true;
      this._checkDismissGestureGuide();
    }

    _recordGestureClick() {
      if (!this._bootDone || this.hasDismissedGestureGuide) return;
      this._gestureClicked = true;
      this._checkDismissGestureGuide();
    }

    _checkDismissGestureGuide() {
      if (this.hasDismissedGestureGuide || this._gestureGuideTimer) return;
      if (this._gestureMoved && this._gestureClicked) {
        this._gestureGuideTimer = setTimeout(() => {
          this.hasDismissedGestureGuide = true;
          const gg = this._id('gesture-guide');
          if (gg) gg.classList.add('is-dismissed');
        }, 2000);
      }
    }

    _dismissTraceOnboarding() {
      if (this.hasSeenTraceHint) return;
      this.hasSeenTraceHint = true;
      try {
        localStorage.setItem('jiangshan_seen_trace_hint', '1');
      } catch (_) {}
      if (this.svg) {
        this.svg.querySelectorAll('.cap-breath-ring').forEach((el) => el.remove());
        this.svg
          .querySelectorAll('.has-trace-hint')
          .forEach((el) => el.classList.remove('has-trace-hint'));
        this._invalidateTypographyLayout();
      }
    }

    _getViewportAspect() {
      if (this.svg && typeof this.svg.getBoundingClientRect === 'function') {
        const r = this._cameraViewportRect || this._getUnscaledSvgRect();
        if (r && r.width > 40 && r.height > 40) {
          this._cameraViewportRect = r;
          return Math.max(0.65, Math.min(1.45, r.height / r.width));
        }
      }
      if (typeof window !== 'undefined' && window.innerWidth < window.innerHeight) {
        return 1.24;
      }
      return 0.7;
    }

    _getDefaultCamera() {
      if (typeof window !== 'undefined') {
        if (window.innerWidth <= 900 && window.innerWidth < window.innerHeight) {
          const w = 340;
          const h = Math.round(w * this._getViewportAspect());
          return { x: 430, y: 225, w, h, zoom: 1000 / w };
        }
        if (window.innerWidth <= 900) {
          return { x: 410, y: 220, w: 380, h: 420, zoom: 1000 / 380 };
        }
      }
      return { x: 350, y: 215, w: 500, h: 420, zoom: 2 };
    }

    _id(id) {
      return document.getElementById(id);
    }

    _svgNode(tag, attrs = {}, parent = null) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, v);
      }
      if (parent) parent.appendChild(node);
      return node;
    }

    _bindDom() {
      this.viewportFrame = this._id('viewport-frame');
      this._stageWrap = this._id('svg-stage-wrap');
      this.svg = this._id('atlas-svg');
      this.grpTerrain = this._id('grp-terrain');
      this.terrainTileLayer = this._id('grp-terrain-tiles');
      const reliefEl = this._id('terrain-relief-img');
      const initReliefHref = reliefEl && typeof reliefEl.getAttribute === 'function' ? reliefEl.getAttribute('href') : '';
      this._usingMobileRelief = Boolean(initReliefHref && initReliefHref.indexOf('terrain_relief_mobile') >= 0);
      this.grpPaleoSea = this._id('grp-paleo-sea');
      this.grpRivers = this._id('grp-rivers');
      this.grpNeighbors = this._id('grp-neighbors');
      this.grpProvinces = this._id('grp-provinces');
      this.grpProvNames = this._id('grp-prov-names');
      this.grpPolities = this._id('grp-polities');
      this.grpPolityLabels = this._id('grp-polity-labels');
      this.grpPrefectures = this._id('grp-prefectures');
      this.grpRegionLabels = this._id('grp-region-labels');
      this.prefClipPath = this._id('prefecture-clip-path');
      this.grpGhostDiff = this._id('grp-ghost-diff');
      this.grpCorridors = this._id('grp-corridors');
      this.grpCorridorNodes = this._id('grp-corridor-nodes');
      this.grpJourney = this._id('grp-journey');
      this.grpSettlements = this._id('grp-settlements');
      this.grpMilestones = this._id('grp-milestones');
      this.grpChallenge = this._id('grp-challenge');
      this.grpGenealogy = this._id('grp-genealogy');
      this.grpAnnotations = this._id('grp-annotations');
      this.hoverTip = this._id('hover-tip');
      this.mapKey = this._id('map-key');
      this.milestoneBalloon = this._id('milestone-balloon');
      this.journeyCard = this._id('journey-card');
    }

    // ---------------- Localization helpers ----------------
    _zh(text) {
      if (!text || typeof text !== 'string') return text;
      if (this.locale === 'zh-tw' && typeof window !== 'undefined' && window.ZH_HANT_CONV) {
        return window.ZH_HANT_CONV.toHant(text);
      }
      return text;
    }

    _toHans(text) {
      if (!text || typeof text !== 'string') return text;
      if (typeof window !== 'undefined' && window.ZH_HANT_CONV) {
        return window.ZH_HANT_CONV.toHans(text);
      }
      return text;
    }

    _applyZhHantDom(root) {
      if (typeof document === 'undefined') return;
      const targetRoot = root || this._id('atlas-shell') || document.body;
      if (!targetRoot) return;
      const isHant = this.locale === 'zh-tw';
      const isHans = this.locale === 'zh';
      if (!isHant && !isHans) return;
      const conv = typeof window !== 'undefined' && window.ZH_HANT_CONV;
      if (!conv) return;

      const walk = (node) => {
        if (!node) return;
        if (node.nodeType === 1) {
          const tag = node.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE') return;
          if (node.id === 'locale-popover') return;
          for (const attr of ['title', 'placeholder', 'aria-label']) {
            if (node.hasAttribute && node.hasAttribute(attr)) {
              const curVal = node.getAttribute(attr);
              const backupKey = `_hansAttr_${attr}`;
              const hantKey = `_hantAttr_${attr}`;
              if (isHant && curVal && /[\u4e00-\u9fff]/.test(curVal)) {
                if (curVal !== node[hantKey]) {
                  const nextVal = conv.toHant(curVal);
                  if (nextVal !== curVal) {
                    node[backupKey] = curVal;
                    node[hantKey] = nextVal;
                    node.setAttribute(attr, nextVal);
                  } else {
                    node[backupKey] = undefined;
                    node[hantKey] = undefined;
                  }
                }
              } else if (isHans && node[backupKey] !== undefined) {
                if (curVal === node[hantKey]) {
                  node.setAttribute(attr, node[backupKey]);
                }
                node[backupKey] = undefined;
                node[hantKey] = undefined;
              }
            }
          }
          const children = node.childNodes;
          if (children && children.length) {
            for (let i = 0; i < children.length; i++) {
              walk(children[i]);
            }
          }
        } else if (node.nodeType === 3) {
          const val = node.nodeValue;
          if (isHant && val && /[\u4e00-\u9fff]/.test(val)) {
            if (val !== node._hantText) {
              const nextVal = conv.toHant(val);
              if (nextVal !== val) {
                node._hansText = val;
                node._hantText = nextVal;
                node.nodeValue = nextVal;
              } else {
                node._hansText = undefined;
                node._hantText = undefined;
              }
            }
          } else if (isHans && node._hansText !== undefined) {
            if (val === node._hantText) {
              node.nodeValue = node._hansText;
            }
            node._hansText = undefined;
            node._hantText = undefined;
          }
        }
      };
      walk(targetRoot);
    }

    uiStr(key, fallback) {
      if (this.locale === 'en' && this.enLocale.strings && this.enLocale.strings[key] !== undefined) {
        return this.enLocale.strings[key];
      }
      return this._zh(fallback);
    }

    // Text drawn on the map (and its key) is letter-spaced and tightly packed: a pair of
    // full-width brackets costs about three characters there, and " · " about two. Data and
    // panels keep （） and the spaced dot; English labels keep their spaces.
    _mapText(text) {
      const out = String(text == null ? '' : text).replace(/（/g, '(').replace(/）/g, ')');
      return this.locale === 'en' ? out : out.replace(/\s*·\s*/g, '·');
    }

    trTerm(text) {
      if (!text) return text;
      if (this.locale !== 'en') return this._zh(text);
      return this._enDict(text);
    }

    trModernCity(text) {
      const res = this.trTerm(text);
      return typeof res === 'string' ? res.replace(/\b([A-Z][a-z]+)\s+Zhou\b/g, '$1zhou') : res;
    }

    _setEnglishLocale(locale) {
      this.enLocale = locale;
      this._enDictReady = Boolean(locale && locale.dict && Object.keys(locale.dict).length);
    }

    _hasEnDict() {
      return this._enDictReady === true;
    }

    _getExtraEnTermMap() {
      const dictRef = (this.enLocale && this.enLocale.dict) || null;
      const hasKeys = this._hasEnDict();
      const loreLoaded = this._isLoreDetailLoaded();
      if (
        this._extraEnTermMap &&
        this._extraEnTermMapDictRef === dictRef &&
        this._extraEnTermMapHasKeys === hasKeys &&
        this._extraEnTermMapLoreLoaded === loreLoaded
      ) {
        return this._extraEnTermMap;
      }
      const dict = dictRef || {};
      const map = {};
      // 1. Stripped parenthetical keys from enLocale.dict (e.g. '南郑（汉中）' -> '南郑': 'Nanzheng')
      for (const [k, v] of Object.entries(dict)) {
        if (!v) continue;
        const strippedK = k.replace(/（[^）]+）|\([^)]+\)/g, '').trim();
        if (strippedK && strippedK !== k && !dict[strippedK] && !map[strippedK]) {
          const strippedV = String(v).replace(/（[^）]+）|\([^)]+\)/g, '').trim();
          if (strippedV) map[strippedK] = strippedV;
        }
      }
      // 2. Strategic passes
      for (const p of HistoricalAtlasController.STRATEGIC_PASSES || []) {
        if (!p) continue;
        if (p.ancientZh && p.ancientEn) {
          map[p.ancientZh] = p.ancientEn;
          const strippedZh = p.ancientZh.replace(/（[^）]+）|\([^)]+\)/g, '').trim();
          const strippedEn = p.ancientEn.replace(/（[^）]+）|\([^)]+\)/g, '').trim();
          if (strippedZh && strippedEn && !map[strippedZh]) map[strippedZh] = strippedEn;
        }
        for (const en of p.eraNames || []) {
          if (en && en.zh && en.en) map[en.zh] = en.en;
        }
        if (p.modernZh && p.modernEn) map[p.modernZh] = p.modernEn;
        if (p.rangeZh && p.rangeEn) map[p.rangeZh] = p.rangeEn;
        if (p.chokepointZh && p.chokepointEn) map[p.chokepointZh] = p.chokepointEn;
      }
      // 2b. Settlement era-dependent names
      for (const d of this.dynasties || []) {
        for (const s of (d && d.settlements) || []) {
          for (const en of (s && s.eraNames) || []) {
            if (en && en.zh && en.en) map[en.zh] = en.en;
          }
        }
      }
      // 3. Historical journeys stops
      for (const j of Object.values(HistoricalAtlasController.HISTORICAL_JOURNEYS || {})) {
        if (j && j.titleZh && j.titleEn) map[j.titleZh] = j.titleEn;
        for (const st of (j && j.stops) || []) {
          if (st && st.name && st.nameEn) {
            map[st.name] = st.nameEn;
            const strippedZh = st.name.replace(/（[^）]+）|\([^)]+\)/g, '').trim();
            const strippedEn = st.nameEn.replace(/（[^）]+）|\([^)]+\)/g, '').trim();
            if (strippedZh && strippedEn && !map[strippedZh]) map[strippedZh] = strippedEn;
          }
          if (st && st.modern && st.modernEn) map[st.modern] = st.modernEn;
        }
      }
      // 4. Landmark events & milestone sites
      for (const lm of HistoricalAtlasController.PLACE_LANDMARK_EVENTS || []) {
        if (lm && lm.site && lm.siteEn) map[lm.site] = lm.siteEn;
        if (lm && lm.zh && lm.en) map[lm.zh] = lm.en;
      }
      const msDict = (this.enLocale && this.enLocale.milestones) || {};
      for (const d of this.dynasties || []) {
        for (const m of (d && d.milestones) || []) {
          if (!m || !m.site) continue;
          const hit = msDict[`${d.key}:${m.year}`];
          const sEn = m.siteEn || (Array.isArray(hit) && hit[1]);
          if (sEn && !map[m.site]) map[m.site] = sEn;
        }
      }
      // 5. Corridors
      const corrDict = (this.enLocale && this.enLocale.corridors) || {};
      for (const c of this.corridors || []) {
        if (!c || !c.title) continue;
        const hit = corrDict[c.key];
        const cEn = (Array.isArray(hit) ? hit[0] : hit && hit.name) || '';
        if (cEn && !map[c.title]) map[c.title] = cEn;
      }
      this._extraEnTermMap = map;
      this._extraEnTermMapDictRef = dictRef;
      this._extraEnTermMapHasKeys = hasKeys;
      this._extraEnTermMapLoreLoaded = loreLoaded;
      return map;
    }

    _enDict(text) {
      if (!text) return '';
      if (text === '中华人民共和国') return "People's Republic of China";
      const dict = this.enLocale && this.enLocale.dict;
      if (!dict) return text;
      if (dict[text]) return dict[text];
      const extra = this._getExtraEnTermMap();
      if (extra[text]) return extra[text];
      const provMatch = String(text).match(
        /^(黑龙江|内蒙古|新疆|广西|宁夏|西藏|北京|天津|上海|重庆|河北|山西|辽宁|吉林|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)(.+)$/
      );
      if (provMatch) {
        const p1 = dict[provMatch[1]] || extra[provMatch[1]];
        const p2 = dict[provMatch[2]] || extra[provMatch[2]];
        if (p1 && p2) return `${p2}, ${p1}`;
      }
      const str = String(text);
      if (str.includes(' · ')) {
        const parts = str.split(' · ').map((p) => this._enDict(p.trim()));
        if (parts.some((p, i) => p !== str.split(' · ')[i].trim())) {
          return parts.join(' · ');
        }
      }
      const parenMatch = str.match(/^([^（(]+)[（(]([^）)]+)[）)]$/);
      if (parenMatch) {
        const baseZh = parenMatch[1].trim();
        const innerZh = parenMatch[2].trim();
        const baseEn = dict[baseZh] || extra[baseZh];
        const innerEn = dict[innerZh] || extra[innerZh];
        if (baseEn && innerEn) return `${baseEn} (${innerEn})`;
        if (baseEn) return baseEn;
      }
      return text;
    }

    _enModernCity(text) {
      const res = this._enDict(text);
      return typeof res === 'string' ? res.replace(/\b([A-Z][a-z]+)\s+Zhou\b/g, '$1zhou') : res;
    }

    _enMilestoneHeadline(d, m) {
      if (m.headlineEn) return m.headlineEn;
      const key = `${d.key}:${m.year}`;
      const hit = this.enLocale.milestones && this.enLocale.milestones[key];
      if (hit) return Array.isArray(hit) ? hit[0] : hit;
      return m.headline;
    }

    _enMilestoneSite(d, m) {
      if (!m || !m.site) return '';
      if (m.siteEn) return m.siteEn;
      const key = `${d.key}:${m.year}`;
      const hit = this.enLocale.milestones && this.enLocale.milestones[key];
      if (Array.isArray(hit) && hit[1]) return hit[1];
      return d && (d.key === 'roc' || d.key === 'prc')
        ? this._enModernCity(m.site)
        : this._enDict(m.site);
    }

    _clampYearToDynasty(dynasty, y) {
      if (!dynasty) return y;
      const idx = this.dynasties.indexOf(dynasty);
      const nextFrom =
        idx >= 0 && idx + 1 < this.dynasties.length
          ? this.dynasties[idx + 1].fromYear
          : dynasty.toYear + 1;
      const maxY = Math.min(dynasty.toYear, nextFrom - 1);
      return Math.max(dynasty.fromYear, Math.min(maxY, y));
    }

    dynastyName(d) {
      return this.locale === 'en' && this.enLocale.dynasties[d.key]
        ? this.enLocale.dynasties[d.key].name
        : this._zh(d.title);
    }

    dynastyBadge(d) {
      if (!d) return this.locale === 'en' ? 'All Eras' : this._zh('历代');
      return this.locale === 'en' && this.enLocale.dynasties[d.key]
        ? this.enLocale.dynasties[d.key].short
        : this._zh(d.badge || d.title);
    }

    dynastySeat(d) {
      return this.locale === 'en' && this.enLocale.dynasties[d.key]
        ? this.enLocale.dynasties[d.key].capital
        : this._zh(d.seat);
    }

    dynastySummary(d) {
      return this.locale === 'en' && this.enLocale.dynasties[d.key]
        ? this.enLocale.dynasties[d.key].desc
        : this._zh(d.summary);
    }

    milestoneHeadline(d, m) {
      if (this.locale === 'en') {
        return this._enMilestoneHeadline(d, m);
      }
      return this._zh(m.headline);
    }

    milestoneSite(d, m) {
      if (!m.site) return '';
      if (this.locale === 'en') {
        return this._enMilestoneSite(d, m);
      }
      return d && (d.key === 'roc' || d.key === 'prc')
        ? this.trModernCity(m.site)
        : this.trTerm(m.site);
    }

    corridorTitle(c) {
      if (this.locale === 'en' && this.enLocale.corridors && this.enLocale.corridors[c.key]) {
        const hit = this.enLocale.corridors[c.key];
        return (Array.isArray(hit) ? hit[0] : hit.name) || c.title;
      }
      return this._zh(c.title);
    }

    corridorSummary(c) {
      if (this.locale === 'en' && this.enLocale.corridors && this.enLocale.corridors[c.key]) {
        const hit = this.enLocale.corridors[c.key];
        return (Array.isArray(hit) ? hit[1] : hit.note) || '';
      }
      return this._zh(c.summary);
    }

    formatYear(y, compact = false) {
      const n = Math.round(y);
      if (this.locale === 'en') {
        if (n <= 0) return `${-n || 1} BCE`;
        return compact ? `${n}` : `${n} CE`;
      }
      if (n <= 0) return `${compact ? '前' : '公元前'}${-n || 1}${compact ? '' : '年'}`;
      return compact ? `${n}` : `公元 ${n} 年`;
    }

    formatSpan(d) {
      if (d && d.key === 'prc') {
        return `${this.formatYear(d.fromYear, true)} —`;
      }
      return `${this.formatYear(d.fromYear, true)} — ${this.formatYear(d.toYear, true)}`;
    }

    static get CHINESE_ERA_SPANS() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.CHINESE_ERA_SPANS) || [[-403, '周威烈王', 23]];
    }

    static get REGIONAL_ERA_TRACKS() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.REGIONAL_ERA_TRACKS) || [];
    }

    _toChineseEraNum(n) {
      if (n <= 1) return '元';
      const digits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
      if (n <= 10) return digits[n];
      if (n < 20) return '十' + digits[n - 10];
      const tens = Math.floor(n / 10);
      const rem = n % 10;
      return digits[tens] + '十' + (rem ? digits[rem] : '');
    }

    _resolveEraSpan(y, dynasty) {
      const yr = Math.round(y);
      if (dynasty && dynasty.key === 'yuan' && yr >= 1264 && yr < 1279) {
        return [1264, '元至元', 1, '元世祖', 'Kublai Khan (Shizu)'];
      }
      const spans = HistoricalAtlasController.CHINESE_ERA_SPANS;
      let match = spans[0];
      for (let i = spans.length - 1; i >= 0; i--) {
        if (yr >= spans[i][0]) {
          if (
            dynasty &&
            yr === dynasty.toYear &&
            spans[i][0] === yr &&
            i > 0 &&
            dynasty.key !== 'sanguo' &&
            dynasty.key !== 'wudai'
          ) {
            match = spans[i - 1];
          } else {
            match = spans[i];
          }
          break;
        }
      }
      return match;
    }

    /**
     * Era span of the regime ruling `coord` in year `y` (or of the named `regime`) when
     * that regime kept its own chronology, e.g. Northern Wei while CHINESE_ERA_SPANS
     * follows the Southern Dynasties; null means the reference track applies.
     */
    _resolveRegionalEraSpan(y, dynasty, coord, regime = null) {
      const yr = Math.round(y);
      const tracks = HistoricalAtlasController.REGIONAL_ERA_TRACKS;
      let track = null;
      if (regime) {
        track = tracks.find((t) => t.regime === regime);
      } else {
        if (!dynasty || !Array.isArray(coord) || !this.snapshots) return null;
        const snap = this.snapshots[this._resolveSnapKey(dynasty, yr)];
        if (!snap) return null;
        let polity = this._polityAt(coord[0], coord[1], snap);
        if (!polity || polity.role === 'neighbor') {
          polity = this._nearestMainPolity(coord, snap) || polity;
        }
        track = polity && tracks.find((t) => t.polities.includes(polity.title) && yr >= t.spans[0][0] && yr <= t.until);
      }
      if (!track || yr < track.spans[0][0] || yr > track.until) return null;
      let match = null;
      for (const sp of track.spans) {
        if (sp[0] <= yr) match = sp;
      }
      return match;
    }

    /**
     * Schematic borders can leave frontier events (e.g. the Six Garrisons of 523) inside
     * a neighboring steppe polity; take the snapshot's main regime if it lies on the
     * nearest of four rings (25–100 km) around the point.
     */
    _nearestMainPolity([lng, lat], snap) {
      const kmPerDegLng = 111.32 * Math.cos(lat * DEG_TO_RAD);
      for (const km of [25, 50, 75, 100]) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 2 * Math.PI;
          const p = this._polityAt(lng + (km * Math.cos(a)) / kmPerDegLng, lat + (km * Math.sin(a)) / 110.57, snap);
          if (p && p.role === 'main') return p;
        }
      }
      return null;
    }

    /**
     * Era label for a dated event (milestone): an explicit `eraRegime` ("reference" or a
     * REGIONAL_ERA_TRACKS regime) wins over the regime ruling the event's location. The
     * override covers events whose subject is not the regime holding that spot, e.g. a
     * Song–Jin treaty pinned on the Jin side of the border.
     */
    _eventEraLabel(dynasty, ev) {
      if (ev.eraRegime === 'reference') return this.formatEraLabel(ev.year, dynasty);
      if (ev.eraRegime) return this.formatEraLabel(ev.year, dynasty, null, ev.eraRegime);
      return this.formatEraLabel(ev.year, dynasty, ev.coord);
    }

    _currentTimelineEraLabel(dynasty) {
      const refLabel = this.formatEraLabel(this.year, dynasty);
      if (!dynasty || this.activePerson || this._isMilestonesHidden()) return refLabel;
      const am = this.activeMilestone;
      let exactM = null;
      if (
        am &&
        am.dynastyKey === dynasty.key &&
        am.milestone &&
        this._clampYearToDynasty(dynasty, am.milestone.year) === this.year
      ) {
        exactM = am.milestone;
      } else if (Array.isArray(dynasty.milestones)) {
        const sameYr = dynasty.milestones.filter(
          (m) => this._clampYearToDynasty(dynasty, m.year) === this.year
        );
        if (sameYr.length) exactM = sameYr[sameYr.length - 1];
      }
      return exactM ? this._eventEraLabel(dynasty, exactM) : refLabel;
    }

    _formatSpanEraZh(sp, targetNum) {
      const [startY, prefix, , monarchZh = ''] = sp;
      const numStr = this._toChineseEraNum(targetNum);
      if (startY >= -140 && startY < 1368 && monarchZh) {
        const dynPfx = ERA_DYNASTY_PREFIXES.find((dp) => prefix.startsWith(dp)) || '';
        const eraName = dynPfx ? prefix.slice(dynPfx.length) : prefix;
        return `${monarchZh}·${eraName}${numStr}年`;
      }
      return `${prefix}${numStr}年`;
    }

    _eraNamePinyin(eraOnly) {
      if (!eraOnly) return '';
      const syls = Array.from(String(eraOnly)).map((ch) => ERA_CHAR_PINYIN[ch] || ch);
      let joined = '';
      for (let i = 0; i < syls.length; i++) {
        const s = syls[i];
        if (i > 0 && /^[aoe]/i.test(s)) joined += "'";
        joined += s;
      }
      return joined ? joined.charAt(0).toUpperCase() + joined.slice(1) : '';
    }

    _formatSpanEraEn(sp, targetNum) {
      const [startY, prefix, , monarchZh = '', monarchEn = ''] = sp;
      if (prefix === '民国') {
        return `Republic of China · Year ${targetNum}`;
      }
      if (startY < -140) {
        if (monarchZh && prefix.startsWith(monarchZh) && prefix.length > monarchZh.length) {
          const sub = prefix.slice(monarchZh.length);
          const subEn =
            sub === '前元'
              ? 'Early Reign'
              : sub === '中元'
                ? 'Middle Reign'
                : sub === '后元'
                  ? 'Late Reign'
                  : this._eraNamePinyin(sub);
          return `${monarchEn || monarchZh} · ${subEn} Year ${targetNum}`;
        }
        return `${monarchEn || monarchZh || prefix} · Year ${targetNum}`;
      }
      const dynPfx = ERA_DYNASTY_PREFIXES.find((dp) => prefix.startsWith(dp)) || '';
      const eraOnly = dynPfx ? prefix.slice(dynPfx.length) : prefix;
      const eraPinyin = this._eraNamePinyin(eraOnly);
      return `${eraPinyin} Year ${targetNum}${monarchEn ? ' · ' + monarchEn : ''}`;
    }

    /**
     * Era label for year `y`. Without `coord` it follows the reference chronology
     * (Zizhi Tongjian convention); with `coord` (or an explicit `regime`) it uses the
     * era of the regime that ruled that place, when it has a REGIONAL_ERA_TRACKS entry.
     */
    formatEraLabel(y, dynasty, coord = null, regime = null) {
      const yr = Math.round(y);
      const regional = coord || regime ? this._resolveRegionalEraSpan(yr, dynasty, coord, regime) : null;
      if (this.locale === 'en') {
        let dynName = dynasty ? this.dynastyName(dynasty) : '';
        if (yr >= 1912) return dynName;
        const match = regional || this._resolveEraSpan(yr, dynasty);
        const prefix = (match && match[1]) || '';
        if (!regional && prefix.startsWith('武周')) dynName = 'Wu Zhou';
        else if (!regional && prefix.startsWith('新莽')) dynName = 'Xin';
        const monarchEn = match && match[4];
        return monarchEn ? `${dynName} · ${monarchEn}` : dynName;
      }
      if (yr >= 1949) {
        if (dynasty && dynasty.key === 'roc' && yr === 1949) {
          return this._zh('民国三十八年');
        }
        return dynasty ? this.dynastyName(dynasty) : this._zh('现代');
      }
      const match = regional || this._resolveEraSpan(yr, dynasty);
      const [startY, , baseNum = 1] = match;
      const num = yr - startY + baseNum;
      return this._zh(this._formatSpanEraZh(match, num));
    }

    // ?lang= value -> 'en' | 'zh-tw' | 'zh', or null when absent/unknown.
    _parseLangParam(raw) {
      const v = String(raw || '').trim().toLowerCase();
      if (!v) return null;
      if (v === 'en' || /^en[-_]/.test(v)) return 'en';
      if (/^(zh-tw|zh_tw|tw|hk|zh-hk|zh_hk|zh-mo|zh_mo|zh-hant|zh_hant|hant)$/.test(v)) return 'zh-tw';
      if (/^(zh|zh-cn|zh_cn|cn|zh-sg|zh_sg|zh-hans|zh_hans|hans)$/.test(v)) return 'zh';
      return null;
    }

    // Locale used when the URL carries no ?lang=: follow the browser, so a non-Chinese system lands
    // on English. Embeds stay with the host page, and crawlers / headless renderers stay on
    // Simplified Chinese so the x-default root is indexed and screenshotted as before.
    _detectDefaultLocale() {
      if (this.embed || typeof navigator === 'undefined' || !navigator) return 'zh';
      const ua = String(navigator.userAgent || '');
      if (/bot|crawl|spider|slurp|headlesschrome|lighthouse|facebookexternalhit|embedly|bingpreview/i.test(ua)) {
        return 'zh';
      }
      const primary = String(
        (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language || ''
      ).toLowerCase();
      if (!primary) return 'zh';
      if (primary === 'zh' || /^zh[-_]/.test(primary)) return /hant|tw|hk|mo/.test(primary) ? 'zh-tw' : 'zh';
      return 'en';
    }

    _readStoredLocale() {
      if (this.embed) return null;
      try {
        if (typeof localStorage === 'undefined' || !localStorage) return null;
        return this._parseLangParam(localStorage.getItem('jiangshan_locale'));
      } catch (_) {
        return null;
      }
    }

    _saveStoredLocale(loc) {
      if (this.embed) return;
      const norm = this._parseLangParam(loc);
      if (!norm) return;
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          localStorage.setItem('jiangshan_locale', norm);
        }
      } catch (_) {}
    }

    _effectiveRenderedLocale() {
      if (this.locale === 'en' && !this._hasEnDict()) {
        return 'en-pending';
      }
      return this.locale;
    }

    _syncUrlLangParam() {
      if (this.embed) return;
      if (this._urlSyncArmed) {
        this._writeUrlState();
        return;
      }
      if (
        typeof window === 'undefined' ||
        typeof location === 'undefined' ||
        !window.history ||
        typeof window.history.replaceState !== 'function'
      ) {
        return;
      }
      try {
        const params = new URLSearchParams(location.search);
        if (this.locale === 'en') {
          params.set('lang', 'en');
        } else if (this.locale === 'zh-tw') {
          params.set('lang', 'zh-tw');
        } else if (this.defaultLocale && this.defaultLocale !== 'zh') {
          params.set('lang', 'zh');
        } else {
          params.delete('lang');
        }
        const qs = params.toString();
        const nextSearch = qs ? `?${qs}` : '';
        const nextUrl = `${location.pathname || '/'}${nextSearch}${location.hash || ''}`;
        const curUrl = `${location.pathname || '/'}${location.search || ''}${location.hash || ''}`;
        if (nextUrl !== curUrl) {
          window.history.replaceState(window.history.state || null, '', nextUrl);
        }
      } catch (_) {}
    }

    // The URL mirrors what the user is looking at, so refresh and share land on the same view.
    // Only restorable state is written; one-shot params (q, place, hover, quiz, ...) are dropped
    // once the user moves on, because they no longer describe the screen.
    _urlStateParams() {
      const prev =
        typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
      const p = new URLSearchParams();
      p.set('year', String(this.year));
      const person = this.activePerson;
      const personKeys = person && Array.isArray(person.profiles) ? person.profiles.map((pr) => String(pr.key || '')) : [];
      if (person && person.profile && person.profile.isStory && person.profile.key) {
        p.set('event', String(person.profile.key));
        if (this.activePersonEventIdx >= 0) p.set('stop', String(this.activePersonEventIdx));
      } else if (personKeys.length && personKeys.every((k) => k && !k.startsWith('adhoc_'))) {
        p.set('person', personKeys.join(','));
        if (this.activePersonEventIdx >= 0) p.set('stop', String(this.activePersonEventIdx));
      } else {
        // A place card can stay open on top of a regime profile, so both are restorable together.
        if (this.activePolity && this.activePolity.curated && this.activePolity.key) {
          p.set('polity', this.activePolity.key);
        }
        if (Array.isArray(this.activeTrace) && this.activeTrace.length === 2) {
          p.set('trace', this.activeTrace.map((v) => Number(v).toFixed(3)).join(','));
        }
      }
      if (prev.has('terrain')) p.set('terrain', prev.get('terrain'));
      if (this.locale === 'en') p.set('lang', 'en');
      else if (this.locale === 'zh-tw') p.set('lang', 'zh-tw');
      else if (this.defaultLocale && this.defaultLocale !== 'zh') p.set('lang', 'zh');
      return p;
    }

    _writeUrlState() {
      if (
        this.embed ||
        typeof window === 'undefined' ||
        typeof location === 'undefined' ||
        !window.history ||
        typeof window.history.replaceState !== 'function'
      ) {
        return;
      }
      try {
        // Commas are legal in a query string; keep person=a,b / trace=lng,lat readable.
        const qs = this._urlStateParams().toString().replace(/%2C/gi, ',');
        const nextUrl = `${location.pathname || '/'}${qs ? `?${qs}` : ''}${location.hash || ''}`;
        const curUrl = `${location.pathname || '/'}${location.search || ''}${location.hash || ''}`;
        // replaceState, not pushState: scrubbing the timeline must not flood the Back button.
        if (nextUrl !== curUrl) window.history.replaceState(window.history.state || null, '', nextUrl);
      } catch (_) {}
    }

    _scheduleUrlSync() {
      if (!this._urlSyncArmed || typeof setTimeout !== 'function') return;
      if (this._urlSyncTimer) clearTimeout(this._urlSyncTimer);
      this._urlSyncTimer = setTimeout(() => {
        this._urlSyncTimer = null;
        // Quiz rounds are not restorable; stopChallenge() writes the post-quiz view instead.
        if (this.challenge) return;
        // Wait for playback / drag to settle instead of rewriting the URL every frame.
        if (this.playing || this.isScrubbing) this._scheduleUrlSync();
        else this._writeUrlState();
      }, 400);
    }

    // A clean home load must stay clean even if the intro animates the timeline, so syncing
    // starts only once the URL already carried state or the user has actually interacted.
    _armUrlSync(hasDeepLinkState) {
      if (this.embed || this._urlSyncArmed || typeof window === 'undefined') return;
      const arm = () => {
        if (this._urlSyncArmed) return;
        this._urlSyncArmed = true;
        for (const t of ['pointerdown', 'keydown', 'wheel']) window.removeEventListener(t, arm, true);
      };
      if (hasDeepLinkState) {
        arm();
        return;
      }
      for (const t of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(t, arm, true);
    }

    // ---------------- Embed mode (?embed=1) ----------------
    // Other sites iframe the atlas with the same state params as share links. The main site gets
    // no UI for this (it is documented in the README); everything below only runs inside an embed.
    _parseEmbedParams(q) {
      if (!q || q.get('embed') !== '1') return null;
      const num = (k) => {
        if (!q.has(k) || q.get(k) === '') return null;
        const n = Math.round(Number(String(q.get(k)).split(',')[0]));
        return Number.isFinite(n) ? n : null;
      };
      return {
        from: num('from'),
        to: num('to'),
        lock: q.get('lock') === '1',
        autoplay: q.get('autoplay') === '1',
        year: num('year'),
      };
    }

    // Narrow the global year bounds; every scrub, step, autoplay and deep link already clamps to them.
    _applyEmbedYearRange() {
      const lo = this.minYear;
      const hi = this.maxYear;
      const clamp = (y) => Math.max(lo, Math.min(hi, y));
      let { from, to } = this.embed;
      if (this.embed.lock && this.embed.year !== null) {
        from = this.embed.year;
        to = this.embed.year;
      }
      if (from === null && to === null) return;
      from = clamp(from === null ? lo : from);
      to = clamp(to === null ? hi : to);
      if (from > to) [from, to] = [to, from];
      if (from === 0 && to === 0) {
        from = 1;
        to = 1;
      } else {
        if (from === 0) from = 1;
        if (to === 0) to = -1;
      }
      this.minYear = from;
      this.maxYear = to;
      if (from > lo || to < hi) this._bandClip = [from, to];
    }

    // The host page's address bar is not ours, and the link out must drop the embed params.
    _embedOpenUrl() {
      const qs = this._urlStateParams().toString().replace(/%2C/gi, ',');
      const base = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
      return `${base}${qs ? `?${qs}` : ''}`;
    }

    _syncEmbedBadge() {
      if (!this.embed) return;
      const titleEl = this._id('embed-badge-title');
      if (!titleEl) return;
      const en = this.locale === 'en';
      const person = this.activePerson;
      let title;
      if (person && Array.isArray(person.profiles) && person.profiles.length) {
        title = person.profiles.map((p) => (en ? p.en : this._zh(p.zh))).join(en ? ' & ' : ' × ');
      } else if (this.activePolity && this.activePolity.curated) {
        const name = en ? this.activePolity.en : this._zh(this.activePolity.zh);
        title = `${this.formatYear(this.year)} · ${name}`;
      } else {
        title = `${this.formatYear(this.year)} · ${this._currentTimelineEraLabel(this.dynasties[this.dynastyIdx])}`;
      }
      titleEl.textContent = title;
    }

    _initEmbedChrome() {
      if (typeof document === 'undefined') return;
      const root = document.documentElement;
      root.classList.add('is-embed');
      if (this.embed.lock) {
        root.classList.add('is-embed-locked');
        if (this.embed.year === null) {
          this.minYear = this.year;
          this.maxYear = this.year;
        }
      }
      const frame = this._id('viewport-frame');
      if (!frame) return;
      const en = this.locale === 'en';
      const make = (tag, id, cls, text) => {
        const el = document.createElement(tag);
        el.id = id;
        if (cls) el.className = cls;
        if (text) el.textContent = text;
        return el;
      };

      // Until clicked, the shield keeps map gestures away from the atlas but leaves default
      // scrolling alone, so a reader scrolling the host article never gets stuck zooming the map.
      const shield = make('div', 'embed-shield', '');
      shield.setAttribute('role', 'button');
      shield.tabIndex = 0;
      shield.appendChild(
        make('span', '', 'embed-shield-hint', en ? 'Click to interact with the map' : this._zh('点击以操作地图'))
      );
      const swallow = (e) => e.stopPropagation();
      for (const t of ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'touchstart', 'touchmove', 'wheel', 'dblclick']) {
        shield.addEventListener(t, swallow);
      }
      const activate = () => {
        this._embedActive = true;
        shield.classList.add('is-hidden');
      };
      shield.addEventListener('click', (e) => {
        e.stopPropagation();
        activate();
      });
      shield.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        activate();
      });
      root.addEventListener('mouseleave', () => {
        this._embedActive = false;
        shield.classList.remove('is-hidden');
      });
      frame.appendChild(shield);

      const badge = make('div', 'embed-badge', 'embed-chip');
      badge.appendChild(make('span', '', 'embed-seal', this.uiStr('brand_seal', '江山时序')));
      badge.appendChild(make('span', '', 'embed-sep'));
      badge.appendChild(make('span', 'embed-badge-title', 'embed-title'));
      frame.appendChild(badge);

      const open = make('a', 'embed-open', 'embed-chip', en ? 'Open in Jiangshan Atlas ↗' : this._zh('在江山时序中打开 ↗'));
      open.target = '_blank';
      open.rel = 'noopener';
      const refreshHref = () => {
        open.href = this._embedOpenUrl();
      };
      for (const t of ['pointerenter', 'focus', 'click']) open.addEventListener(t, refreshHref);
      refreshHref();
      frame.appendChild(open);

      frame.appendChild(
        make('div', 'embed-disclaimer', '', en ? 'Historical borders are approximate' : this._zh('历史疆域为示意性近似'))
      );

      this._syncEmbedBadge();

      if (this.embed.autoplay && !this.embed.lock) {
        const q = new URLSearchParams(location.search);
        if (q.has('person') || q.has('event') || q.has('journey')) {
          // The trajectory opens asynchronously after the full snapshots load.
          let tries = 0;
          const timer = setInterval(() => {
            if (this.activePerson) {
              clearInterval(timer);
              if (!this.personTimer) this.togglePersonAutoplay();
            } else if (++tries > 60) {
              clearInterval(timer);
            }
          }, 150);
        } else {
          setTimeout(() => {
            if (!this.playing) this.startAutoplay();
          }, 600);
        }
      }
    }

    applyLocale(opts = null) {
      const fromBoot = Boolean(opts && opts.fromBoot);
      if (this.locale === 'en' && !this._hasEnDict()) {
        if (fromBoot) this._refreshBandLabels();
        this._ensureEnglishLocale().then(() => {
          if (this.locale === 'en' && this._hasEnDict()) this.applyLocale();
        });
        return;
      }
      if (this.locale === 'zh-tw' && !this._hasZhHant()) {
        if (fromBoot) this._refreshBandLabels();
        this._ensureZhHant().then(() => {
          if (this.locale === 'zh-tw' && this._hasZhHant()) this.applyLocale();
        });
        return;
      }
      document.documentElement.lang =
        this.locale === 'en' ? 'en' : this.locale === 'zh-tw' ? 'zh-Hant' : 'zh-CN';
      this._syncDocumentSeoMeta();
      this._syncSeoDirectoryLocale();

      this._id('txt-seal').textContent = this.uiStr('brand_seal', '江山时序');
      const homeLink = this._id('act-home');
      if (homeLink) {
        // Home = a clean URL in the current language; this is the "reset" entry point.
        homeLink.href =
          this.locale === 'en'
            ? './?lang=en'
            : this.locale === 'zh-tw'
              ? './?lang=zh-tw'
              : this.defaultLocale && this.defaultLocale !== 'zh'
                ? './?lang=zh'
                : './';
        homeLink.title = this.locale === 'en' ? 'Back to home' : this._zh('回到首页');
      }
      this._id('txt-subtitle').textContent = this.uiStr('brand_sub', '中国历史地图 · 战国 → 今');
      const lblLayersBtn = this._id('lbl-layers-btn');
      if (lblLayersBtn) {
        lblLayersBtn.textContent = this.uiStr('btn_layers', '图层');
      }
      const actLayersBtn = this._id('act-layers-menu');
      if (actLayersBtn) {
        actLayersBtn.title =
          this.locale === 'en' ? 'Toggle map layers' : '展开或收起地图图层开关';
      }
      const lblTerrainChk = this._id('lbl-terrain-chk');
      if (lblTerrainChk) {
        lblTerrainChk.textContent = this.uiStr('toggle_terrain', '山川水系');
      }
      const grpHist = this._id('txt-layer-grp-hist');
      if (grpHist) {
        grpHist.textContent = this.uiStr('layer_grp_hist', '历史舆图要素');
      }
      const grpMod = this._id('txt-layer-grp-mod');
      if (grpMod) {
        grpMod.textContent = this.uiStr('layer_grp_mod', '山川与现代参照');
      }
      this._id('lbl-provinces').textContent = this.uiStr('toggle_modern', '现代省界');
      this._id('lbl-prov-names').textContent = this.uiStr('toggle_modern_labels', '现代省名');
      this._id('lbl-polities').textContent = this.uiStr('toggle_realms', '历史疆域');
      this._id('lbl-prefectures').textContent =
        this.locale === 'en' ? 'Admin Divisions' : '州道政区';
      this._id('lbl-settlements').textContent = this.uiStr('toggle_cities', '古地名');
      const lblCorridors = this._id('lbl-corridors');
      lblCorridors.textContent = this.uiStr('toggle_routes', '关河丝路');
      if (lblCorridors.parentElement) {
        lblCorridors.parentElement.title =
          this.locale === 'en'
            ? 'Great Wall · Grand Canal · Silk Road'
            : '长城 · 大运河 · 丝绸之路';
      }
      const lblMilestones = this._id('lbl-milestones');
      lblMilestones.textContent = this.uiStr('toggle_events', '重大事件');
      if (lblMilestones.parentElement) {
        lblMilestones.parentElement.title =
          this.locale === 'en'
            ? 'When off, timeline stepping & autoplay stop only at territory changes'
            : this._zh('关闭后，时间轴步进与播放仅停靠疆域变化节点');
      }
      const lblReset = this._id('lbl-reset-camera') || this._id('act-reset-camera');
      lblReset.textContent = this.uiStr('btn_reset', '复位视图');
      const actReset = this._id('act-reset-camera');
      if (actReset) {
        actReset.title = this.locale === 'en' ? 'Reset camera view' : '复位视图';
      }
      this._syncChallengeTriggerUi();
      const locBtn = this._id('act-locale-menu');
      if (locBtn) {
        const locTitle =
          this.locale === 'en'
            ? 'Switch language'
            : this._zh('切换语言 / Switch language');
        locBtn.title = locTitle;
        if (typeof locBtn.setAttribute === 'function') {
          locBtn.setAttribute('aria-label', locTitle);
        }
      }
      const locPopover = this._id('locale-popover');
      if (locPopover && typeof locPopover.querySelectorAll === 'function') {
        locPopover.querySelectorAll('.locale-pop-item').forEach((item) => {
          const active = item.dataset && item.dataset.locale === this.locale;
          item.classList.toggle('is-selected', Boolean(active));
          if (typeof item.setAttribute === 'function') {
            item.setAttribute('aria-checked', active ? 'true' : 'false');
          }
        });
      }
      const ghBtn = this._id('act-github-star');
      if (ghBtn) {
        ghBtn.title =
          this.locale === 'en'
            ? 'Star DeanChensj/jiangshan-map on GitHub'
            : this._zh('在 GitHub 上为「江山时序」点亮 Star');
      }
      const moreBtn = this._id('act-more-menu');
      if (moreBtn) {
        const moreLbl =
          this.locale === 'en' ? 'More actions & about' : this._zh('更多操作与关于');
        moreBtn.title = moreLbl;
        if (typeof moreBtn.setAttribute === 'function') {
          moreBtn.setAttribute('aria-label', moreLbl);
        }
      }
      const setMoreCopy = (id, enTxt, zhTxt) => {
        const el = this._id(id);
        if (el) el.textContent = this.locale === 'en' ? enTxt : this._zh(zhTxt);
      };
      setMoreCopy('lbl-more-copy-link', 'Copy Share Link', '复制当前链接');
      setMoreCopy('sub-more-copy-link', 'Current year, person, or event', '含当前年份、人物或事件定位');
      setMoreCopy('lbl-more-guide', 'About', '关于本站');
      setMoreCopy('sub-more-guide', 'Guide · Sources & notices', '玩法指南 · 数据来源与声明');
      const aboutHrefBase =
        this.locale === 'en'
          ? 'topics/about-en.html'
          : this.locale === 'zh-tw'
            ? 'topics/about.html?lang=zh-tw'
            : 'topics/about.html';
      const guideLink = this._id('lnk-more-guide');
      if (guideLink) guideLink.href = aboutHrefBase;
      setMoreCopy('lbl-more-story', 'Making-Of', '创作手记');
      setMoreCopy('sub-more-story', 'From textbook maps to Jiangshan (ZH)', '从课本插图到开源历史地图');
      setMoreCopy('lbl-more-contact', 'Feedback', '留言勘误');
      setMoreCopy('sub-more-contact', 'Guestbook · Report errors', '访客留言 · 纠错与建议反馈');
      setMoreCopy('lbl-more-github', 'GitHub Repository', 'GitHub 开源仓库');
      setMoreCopy('sub-more-github', 'DeanChensj/jiangshan-map · ★ Star', 'DeanChensj/jiangshan-map · ★ Star');
      if (typeof this._updateFeedbackUi === 'function') this._updateFeedbackUi();
      this._syncAnnotateTriggerUi();
      if (typeof this._updateAnnotateUi === 'function') this._updateAnnotateUi();
      this._updateMusicUi();
      this._updateAutoplayUi();
      this._updatePlaySpeedUi();
      const narratorBtn = this._id('act-narrator');
      if (narratorBtn) {
        if (typeof this._updateNarratorUi === 'function') {
          this._updateNarratorUi();
        } else {
          const nTitle =
            this.locale === 'en'
              ? 'Autoplay with voice narration'
              : this._zh('语音讲解（随自动播放朗读时间轴事件）');
          narratorBtn.title = nTitle;
          narratorBtn.setAttribute('aria-label', nTitle);
        }
      }
      this._id('gesture-guide').textContent = this.uiStr(
        'hint',
        '滚轮缩放地图或时间轴 · 拖拽平移 · 点击城名或双击查沿革 · ← → 逐事件（Shift ±10年） · 空格播放'
      );
      this._id('txt-seat-label').textContent = this.uiStr('capital_k', '都城');
      this._id('txt-milestones-heading').textContent = this.uiStr('events_h', '重大事件');
      this._id('txt-disclaimer').textContent = this.uiStr(
        'caveat',
        '历史疆域与政区为示意性近似，非精确测绘边界。地形晕渲据 SRTM、GMTED2010 公开高程数据。'
      );
      const disclaimerAboutLink = this._id('lnk-disclaimer-about');
      if (disclaimerAboutLink) {
        disclaimerAboutLink.textContent =
          this.locale === 'en' ? 'Sources & notices' : this._zh('数据源与声明');
        disclaimerAboutLink.href = `${aboutHrefBase}#sec-disclaimer`;
      }
      this._id('txt-year-suffix').textContent = this.uiStr('year_unit', '年');
      this._syncStepNavTooltips();
      const inpYear = this._id('inp-year');
      if (inpYear) {
        inpYear.setAttribute(
          'aria-label',
          this.locale === 'en' ? 'Enter year (negative for BCE)' : '输入年份（负数为公元前）'
        );
      }
      const scrubberDock = this._id('scrubber-dock');
      if (scrubberDock) {
        scrubberDock.setAttribute(
          'aria-label',
          this.locale === 'en' ? 'Historical timeline' : '历史年份时间轴'
        );
      }
      const scrubberTrack = this._id('scrubber-track');
      if (scrubberTrack) {
        scrubberTrack.setAttribute(
          'aria-label',
          this.locale === 'en' ? 'Year slider' : '年份滑块'
        );
        scrubberTrack.title = this.embed ? '' : this._scrubberMouseHint();
      }
      this._syncMobileYearEditorLocale();
      const chroniclePane = this._id('chronicle-pane');
      if (chroniclePane) {
        chroniclePane.setAttribute(
          'aria-label',
          this.locale === 'en' ? 'Historical era details' : '历史时期详情'
        );
      }
      const atlasSvg = this._id('atlas-svg');
      if (atlasSvg) {
        atlasSvg.setAttribute(
          'aria-label',
          this.locale === 'en' ? 'Historical Atlas of China' : '中国历史地图'
        );
      }
      this._id('txt-genealogy-kicker').textContent = this.activePerson
        ? this.activePerson.profile && this.activePerson.profile.isRelic
          ? this.locale === 'en'
            ? 'Relic Provenance · Across Dynasties'
            : '点物溯史 · 传世国器流转'
          : this.activePerson.profile && this.activePerson.profile.isStory
            ? this.locale === 'en'
              ? 'Event Storyline · Multi-Act Chronicle'
              : '点事溯局 · 历史大事件全脉络'
            : this.locale === 'en'
              ? 'Person Chronicle · Key Life Milestones'
              : '点人溯事 · 生平大事记'
        : this.uiStr('trace_kicker', '点地溯源 · 古今政区沿革');
      if (typeof this._syncQuizModeTabs === 'function') {
        this._syncQuizModeTabs();
      } else {
        const locTab = this._id('tab-quiz-locate');
        const eraTab = this._id('tab-quiz-era');
        if (locTab) locTab.textContent = this.locale === 'en' ? 'Pinpoint' : this._zh('舆图寻址');
        if (eraTab) eraTab.textContent = this.locale === 'en' ? 'Era Guess' : this._zh('看图断代');
      }
      const searchInp = this._id('inp-map-search');
      const searchBox = this._id('map-search-box');
      if (searchInp) {
        const isExpanded =
          (typeof document !== 'undefined' && document.activeElement === searchInp) ||
          Boolean(searchBox && searchBox.classList.contains('is-expanded'));
        const searchPh = this._searchPlaceholder(isExpanded);
        const searchAria =
          this.locale === 'en'
            ? 'Search historical figures (single or pair, e.g. Li Bai, Du Fu), ancient/modern cities, event storylines, prefectures, or eras'
            : this._zh('搜历史人物（支持双人同框如：李白 杜甫）、古今地名、历史事件始末、州府或帝王年号');
        searchInp.placeholder = searchPh;
        searchInp.setAttribute('aria-label', searchAria);
      }
      if (this._syncSearchClearBtn) this._syncSearchClearBtn();
      if (searchBox) {
        searchBox.setAttribute(
          'aria-label',
          this.locale === 'en'
            ? 'Quick search for historical figures, places, prefectures, eras, and place quiz'
            : '快速检索历史人物、古今地名、州府、帝王年号与古地名寻址'
        );
      }
      const closeChalBtn = this._id('act-close-challenge');
      if (closeChalBtn) {
        const lbl = this.locale === 'en' ? 'Exit quiz' : '退出挑战';
        closeChalBtn.title = lbl;
        if (typeof closeChalBtn.setAttribute === 'function') {
          closeChalBtn.setAttribute('aria-label', lbl);
        }
      }
      const expandGenBtn = this._id('act-expand-genealogy');
      if (expandGenBtn) {
        const lbl = this.locale === 'en' ? 'Expand / collapse genealogy panel' : '展开/收起沿革面板';
        expandGenBtn.title = lbl;
        if (typeof expandGenBtn.setAttribute === 'function') {
          expandGenBtn.setAttribute('aria-label', lbl);
        }
      }
      const closeGenBtn = this._id('act-close-genealogy');
      if (closeGenBtn) {
        const lbl = this.locale === 'en' ? 'Close' : '关闭';
        closeGenBtn.title = lbl;
        if (typeof closeGenBtn.setAttribute === 'function') {
          closeGenBtn.setAttribute('aria-label', lbl);
        }
      }
      const ariaMap = [
        ['layers-popover', 'Map layers', '地图图层开关'],
        ['more-popover', 'More actions & about', '更多操作与关于'],
        ['challenge-card', 'Ancient Place Quiz', '古地名小试挑战'],
        ['genealogy-card', 'Place administrative genealogy', '古今地点沿革卡片'],
        ['journey-card', 'Historical route overlay', '行迹叠图卡片'],
      ];
      for (const [id, enLbl, zhLbl] of ariaMap) {
        const el = this._id(id);
        if (el && typeof el.setAttribute === 'function') {
          el.setAttribute('aria-label', this.locale === 'en' ? enLbl : zhLbl);
        }
      }
      this._syncTogglePaneButton();

      if (!fromBoot || this.locale !== 'zh') {
        this.grpProvNames.querySelectorAll('.province-caption').forEach((node) => {
          if (node.dataset.rawName) node.textContent = this.trTerm(node.dataset.rawName);
        });
        this.grpNeighbors.querySelectorAll('.neighbor-caption').forEach((node) => {
          if (node.dataset.rawName) node.textContent = this._mapText(this.trTerm(node.dataset.rawName));
        });
        if (this.grpRivers) {
          this.grpRivers.querySelectorAll('.hydro-label').forEach((node) => {
            node.textContent =
              this.locale === 'en' ? node.dataset.en || '' : this._mapText(this._zh(node.dataset.zh || ''));
          });
        }
      }

      this._refreshBandLabels();
      this._updateScaleBar();
      this.activeSettlementMask = null;
      this.activeCorridorMask = null;
      this._lastLegendKey = null;
      this._lastPersonCardKey = null;
      this._invalidateTypographyLayout();

      if (fromBoot) return;

      const cur = this.dynasties[this.dynastyIdx];
      this._runWithDeferredTypography(() => {
        if (cur) {
          this._renderChroniclePane(cur);
          this._renderSettlements(cur);
          this._renderCorridors();
          this._renderMilestones(cur);
          const targetSnapKey = this.activeSnapKey || this._resolveSnapKey(cur, this.year);
          this._withSnapshot(targetSnapKey, (snap) => {
            if (
              this.dynasties[this.dynastyIdx] !== cur ||
              this._resolveSnapKey(cur, this.year) !== targetSnapKey
            ) {
              return;
            }
            this._renderPolitiesAndPrefectures(cur, snap);
          });
          if (!this.activePerson) {
            this._syncAutoMilestoneBalloon(cur);
          }
          this._syncScrubberUi();
        }
        if (this.activeTrace) {
          this._openGenealogy(this.activeTrace[0], this.activeTrace[1], null, {
            fromYearSync: true,
            preserveScroll: true,
          });
        } else if (this.activePerson && this._isPersonLoaded()) {
          const rebuilt = this._buildPersonTracksAndEvents(
            this.activePerson.profiles || [this.activePerson.profile]
          );
          if (rebuilt) {
            rebuilt.intersectOnly = Boolean(this.activePerson.intersectOnly);
            this.activePerson = rebuilt;
            if (this._personCompare) this._personCompare.state = rebuilt;
          }
          this._renderPersonPinsOverlay();
          this._renderPersonChronicleCard(true);
        }
        if (this.activeCustomRoute) {
          this._renderCustomRoute(this.activeCustomRoute, this.camera.zoom);
        }
      });
      if (this.challenge) {
        if (
          this.challenge.variant === 'era' &&
          typeof this._refreshEraChallengeLocale === 'function'
        ) {
          this._refreshEraChallengeLocale();
        } else {
          this.grpSettlements.classList.add('is-hidden');
          const chkM = this._id('chk-milestones');
          this.grpMilestones.classList.toggle(
            'is-hidden',
            !this.challenge.answered || Boolean(chkM && !chkM.checked)
          );
          if (this.challenge.finished || this.challenge.index >= this.challenge.deck.length) {
            this._finishChallenge();
          } else if (this.challenge.answered) {
            this._renderChallengeQuestionText();
            this._renderChallengeAnsweredVerdict();
          } else if (this.challenge.pendingGuess) {
            const savedPin = this.challenge.pendingGuess;
            this._renderChallengeQuestionText();
            this._previewLocatePin(savedPin[0], savedPin[1]);
          } else {
            this.presentChallengeRound();
          }
          if (typeof this._syncChallengeMobileDock === 'function') this._syncChallengeMobileDock();
        }
      }
      this._applyZhHantDom();
    }

    // ---------------- Base Layers ----------------
    _isHydroVisible(item, year) {
      if (!item) return false;
      const y = year !== undefined ? year : this.year;
      if (item.appear !== undefined && y < item.appear) return false;
      if (item.vanish !== undefined && y >= item.vanish) return false;
      return true;
    }

    _hydroLabelPair(lb, year = this.year) {
      if (!lb) return { zh: '', en: '' };
      if (Array.isArray(lb.eraNames)) {
        const y = year !== undefined ? year : this.year;
        for (const en of lb.eraNames) {
          if (
            (en.from === undefined || y >= en.from) &&
            (en.until === undefined || y < en.until)
          ) {
            return { zh: en.zh || lb.zh || '', en: en.en || lb.en || '' };
          }
        }
      }
      return { zh: lb.zh || '', en: lb.en || '' };
    }

    _hydroCourseMask(year) {
      if (!this.hydroData) return '';
      const y = year !== undefined ? year : this.year;
      const rMask = (this.hydroData.rivers || [])
        .filter((r) => r.appear !== undefined || r.vanish !== undefined)
        .map((r) => (this._isHydroVisible(r, y) ? '1' : '0'))
        .join('');
      const lMask = (this.hydroData.lakes || [])
        .filter((l) => l.appear !== undefined || l.vanish !== undefined)
        .map((l) => (this._isHydroVisible(l, y) ? '1' : '0'))
        .join('');
      const tMask = (this.hydroData.labels || [])
        .filter((t) => (t.appear !== undefined || t.vanish !== undefined) && !t.tier)
        .map((t) => (this._isHydroVisible(t, y) ? '1' : '0'))
        .join('');
      const pMask = (this.hydroData.paleoSea || [])
        .filter((p) => p.appear !== undefined || p.vanish !== undefined)
        .map((p) => (this._isHydroVisible(p, y) ? '1' : '0'))
        .join('');
      return `${rMask}:${lMask}:${tMask}:${pMask}`;
    }

    _hydroMask(year) {
      if (!this.hydroData) return '';
      const y = year !== undefined ? year : this.year;
      const base = this._hydroCourseMask(y);
      const eMask = (this.hydroData.labels || [])
        .filter((t) => t.eraNames || (t.tier && (t.appear !== undefined || t.vanish !== undefined)))
        .map((t) => (this._isHydroVisible(t, y) ? this._hydroLabelPair(t, y).zh : '0'))
        .join('|');
      return `${base}:${eMask}`;
    }

    _buildTerrainRivers() {
      if (!this.hydroData) return;
      this.activeHydroMask = this._hydroMask(this.year);
      if (this.grpPaleoSea) {
        this.grpPaleoSea.innerHTML = '';
        for (const ps of this.hydroData.paleoSea || []) {
          if (!this._isHydroVisible(ps, this.year)) continue;
          const d = this.projector.multiRingsToSvgPath(ps.polys || []);
          if (!d) continue;
          this._svgNode(
            'path',
            { d, class: 'paleo-sea', 'fill-rule': 'evenodd' },
            this.grpPaleoSea
          );
        }
      }
      if (!this.grpRivers) return;
      this.grpRivers.innerHTML = '';

      // 1. Render lakes first (underneath river inflows/outflows)
      for (const lk of this.hydroData.lakes || []) {
        if (!this._isHydroVisible(lk, this.year)) continue;
        const d = (lk.rings || []).map((r) => this.projector.ringToSvgPath(r)).join('');
        if (!d) continue;
        const lkCls = lk.rank <= 2 ? 'hydro-lake rank-major' : 'hydro-lake';
        this._svgNode('path', { d, class: lkCls }, this.grpRivers);
      }

      // 2. Render subtle parchment casing under trunk rivers (Yangtze, Yellow, Huai)
      for (const riv of this.hydroData.rivers || []) {
        if (riv.rank !== 1 || !this._isHydroVisible(riv, this.year)) continue;
        let d = '';
        for (const line of riv.lines || []) {
          for (let i = 0; i < line.length; i++) {
            const [px, py] = this.projector.toScreen(line[i][0], line[i][1]);
            d += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
          }
        }
        if (!d) continue;
        this._svgNode('path', { d, class: 'hydro-river-casing' }, this.grpRivers);
      }

      // 3. Render river strokes by rank hierarchy
      for (const riv of this.hydroData.rivers || []) {
        if (!this._isHydroVisible(riv, this.year)) continue;
        let d = '';
        for (const line of riv.lines || []) {
          for (let i = 0; i < line.length; i++) {
            const [px, py] = this.projector.toScreen(line[i][0], line[i][1]);
            d += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
          }
        }
        if (!d) continue;
        const rankCls =
          riv.rank === 1
            ? 'rank-trunk'
            : riv.rank === 2
              ? 'rank-major'
              : riv.rank <= 4
                ? 'rank-med'
                : 'rank-minor';
        this._svgNode(
          'path',
          { d, class: `hydro-river ${rankCls}` },
          this.grpRivers
        );
      }

      // 4. Render classical & bilingual water and mountain-range captions
      for (const lb of this.hydroData.labels || []) {
        if (!lb.coord || !this._isHydroVisible(lb, this.year)) continue;
        const [lx, ly] = this.projector.toScreen(lb.coord[0], lb.coord[1]);
        const tier = lb.tier || (lb.kind === 'range' || lb.kind === 'desert' ? 1 : 0);
        const kindCls =
          lb.kind === 'trunk'
            ? 'is-trunk'
            : lb.kind === 'lake'
              ? 'is-lake'
              : lb.kind === 'range'
                ? 'is-range is-crowded-hidden'
                : lb.kind === 'desert'
                  ? 'is-range is-desert is-crowded-hidden'
                  : tier > 0
                    ? 'is-river is-detail-hydro is-crowded-hidden'
                    : 'is-river';
        const rot = lb.rot || 0;
        const { zh, en } = this._hydroLabelPair(lb, this.year);
        const lxStr = lx.toFixed(1);
        const lyStr = ly.toFixed(1);
        const tNode = this._svgNode(
          'text',
          {
            class: `hydro-label ${kindCls}`,
            'data-x': lxStr,
            'data-y': lyStr,
            'data-base-x': lxStr,
            'data-base-y': lyStr,
            'data-rot': String(rot),
            'data-tier': String(tier),
            'data-zh': zh,
            'data-en': en,
            transform: `translate(${lxStr},${lyStr}) rotate(${rot})`,
          },
          this.grpRivers
        );
        tNode.textContent = this.locale === 'en' ? en : this._mapText(this._zh(zh));
      }
    }

    toggleTerrainMode(forceState) {
      this.terrainMode =
        forceState !== undefined ? Boolean(forceState) : !this.terrainMode;
      if (this.svg) {
        this.svg.classList.toggle('terrain-active', this.terrainMode);
      }
      if (this.grpTerrain) {
        this.grpTerrain.classList.toggle('is-hidden', !this.terrainMode);
      }
      if (this.grpRivers && this.grpRivers.classList) {
        this.grpRivers.classList.toggle('is-hidden', !this.terrainMode);
      }
      const chk = this._id('chk-terrain');
      if (chk) {
        chk.checked = this.terrainMode;
      }
      if (this.terrainMode) this._scheduleTerrainTiles();
      this._invalidateTypographyLayout();
      if (this.svg && this.camera && this.grpCorridors && this.grpSettlements) {
        this._rescaleSvgTypography();
      }
    }

    _buildProvinceBoundaryPaths() {
      if (this._cachedProvinceBoundaryPaths) {
        return this._cachedProvinceBoundaryPaths;
      }
      const spec =
        typeof window !== 'undefined' &&
        window.PROVINCE_BOUNDARY_SPEC &&
        this.provinces === window.PROVINCE_OUTLINES
          ? window.PROVINCE_BOUNDARY_SPEC
          : null;
      if (spec) {
        const { R: rev, arcs: rawArcs, masks, provs: pMap, tiles: tSpec } = spec;
        const simpCache = new Array(masks.length);
        const getSimpArc = (aid) => {
          let pts = simpCache[aid];
          if (pts) return pts;
          const s = rawArcs[aid];
          const m = masks[aid];
          pts = [];
          let si = 0,
            sn = s.length,
            x = 0,
            y = 0,
            vIdx = 0;
          let mi = 0,
            mn = m.length,
            nextKeep = 0;
          while (si < sn) {
            let b,
              sh = 0,
              v = 0;
            do {
              b = rev[s.charCodeAt(si++)];
              v |= (b & 31) << sh;
              sh += 5;
            } while (b >= 32);
            x += v & 1 ? ~(v >>> 1) : v >>> 1;
            sh = 0;
            v = 0;
            do {
              b = rev[s.charCodeAt(si++)];
              v |= (b & 31) << sh;
              sh += 5;
            } while (b >= 32);
            y += v & 1 ? ~(v >>> 1) : v >>> 1;
            if (vIdx === nextKeep) {
              const sc = this.projector.toScreen(x / 100, y / 100);
              pts.push([sc[0], sc[1], `${sc[0].toFixed(1)} ${sc[1].toFixed(1)}`]);
              if (mi < mn) {
                let mb,
                  msh = 0,
                  mv = 0;
                do {
                  mb = rev[m.charCodeAt(mi++)];
                  mv |= (mb & 31) << msh;
                  msh += 5;
                } while (mb >= 32);
                nextKeep += mv & 1 ? ~(mv >>> 1) : mv >>> 1;
              } else {
                nextKeep = -1;
              }
            }
            vIdx++;
          }
          return (simpCache[aid] = pts);
        };
        const renderChainSeq = (refs, closed) => {
          const seqPts = [];
          for (let r = 0; r < refs.length; r++) {
            const ref = refs[r];
            const pts = getSimpArc(ref < 0 ? ~ref : ref);
            if (ref < 0) {
              for (let i = pts.length - 1 - (seqPts.length ? 1 : 0); i >= 0; i--) {
                seqPts.push(pts[i]);
              }
            } else {
              for (let i = seqPts.length ? 1 : 0; i < pts.length; i++) {
                seqPts.push(pts[i]);
              }
            }
          }
          if (!seqPts.length) return '';
          if (closed) {
            const limit =
              seqPts[seqPts.length - 1][0] === seqPts[0][0] &&
              seqPts[seqPts.length - 1][1] === seqPts[0][1]
                ? seqPts.length - 1
                : seqPts.length;
            if (limit < 3) return '';
            let d = `M${seqPts[0][2]}`;
            for (let i = 1; i < limit; i++) d += `L${seqPts[i][2]}`;
            return d + 'Z';
          }
          let d = `M${seqPts[0][2]}`;
          for (let i = 1; i < seqPts.length; i++) d += `L${seqPts[i][2]}`;
          return d;
        };
        const provPaths = new Map();
        for (const prov of this.provinces || []) {
          const ringList = prov && pMap[prov.code];
          if (!ringList) continue;
          let pd = '';
          for (let i = 0; i < ringList.length; i++) pd += renderChainSeq(ringList[i], true);
          if (pd) provPaths.set(prov, pd);
        }
        const tiles = [];
        let interior = '';
        let outer = '';
        for (let t = 0; t < tSpec.length; t++) {
          const [tiRefs, toRefs] = tSpec[t];
          let tInt = '';
          let tOut = '';
          for (let i = 0; i < tiRefs.length; i++) tInt += renderChainSeq(tiRefs[i], false);
          for (let i = 0; i < toRefs.length; i++) tOut += renderChainSeq(toRefs[i], false);
          tiles.push({ interior: tInt, outer: tOut, combined: `${tInt}${tOut}` });
          interior += tInt;
          outer += tOut;
        }
        this._cachedProvinceBoundaryPaths = {
          interior,
          outer,
          combined: `${interior}${outer}`,
          tiles,
          provPaths,
        };
        return this._cachedProvinceBoundaryPaths;
      }
      this._cachedProvinceBoundaryPaths = {
        interior: '',
        outer: '',
        combined: '',
        tiles: [],
        provPaths: new Map(),
      };
      return this._cachedProvinceBoundaryPaths;
    }

    _buildModernProvinces() {
      const bounds = this._buildProvinceBoundaryPaths();
      const dashPaths = [];
      for (const prov of this.provinces) {
        const isDash = String(prov.code).includes('_JD');
        const pathD = isDash
          ? this.projector.multiRingsToSvgPath(prov.rings)
          : (bounds.provPaths && bounds.provPaths.get(prov)) ||
            this.projector.multiRingsToSvgPath(prov.rings);
        const path = this._svgNode(
          'path',
          {
            d: pathD,
            class: isDash ? 'province-shape maritime-dash' : 'province-shape',
          },
          this.grpProvinces
        );
        if (isDash) {
          dashPaths.push(path);
        } else {
          path.dataset.provTitle = prov.title;
          const [cx, cy] = this.projector.toScreen(prov.hub[0], prov.hub[1]);
          const lbl = this._svgNode(
            'text',
            { x: cx.toFixed(1), y: cy.toFixed(1), class: 'province-caption' },
            this.grpProvNames
          );
          const rawShort = prov.title.replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, '');
          lbl.dataset.rawName = rawShort;
          lbl.textContent = this.trTerm(rawShort);
        }
      }
      const tiles = bounds.tiles && bounds.tiles.length ? bounds.tiles : [bounds];
      for (const tile of tiles) {
        if (tile.combined) {
          this._svgNode(
            'path',
            { d: tile.combined, class: 'province-boundary-casing' },
            this.grpProvinces
          );
        }
      }
      for (const tile of tiles) {
        if (tile.interior) {
          this._svgNode(
            'path',
            { d: tile.interior, class: 'province-boundary-interior' },
            this.grpProvinces
          );
        }
      }
      for (const tile of tiles) {
        if (tile.outer) {
          this._svgNode(
            'path',
            { d: tile.outer, class: 'province-boundary-outer' },
            this.grpProvinces
          );
        }
      }
      for (const dp of dashPaths) {
        if (this.grpProvinces && this.grpProvinces.appendChild) {
          this.grpProvinces.appendChild(dp);
        }
      }
    }

    _buildNeighborCountries() {
      const list = Array.isArray(this.snapshots.neighbors) ? this.snapshots.neighbors : [];
      for (const item of list) {
        const path = this._svgNode(
          'path',
          { d: this.projector.shapeToSvgPath(item.shape, false), class: 'neighbor-shape' },
          this.grpNeighbors
        );
        path.dataset.countryTitle = item.title;
        if (item.anchor) {
          const [cx, cy] = this.projector.toScreen(item.anchor[0], item.anchor[1]);
          const lbl = this._svgNode(
            'text',
            {
              'data-x': cx.toFixed(1),
              'data-y': cy.toFixed(1),
              'data-base-x': cx.toFixed(1),
              'data-base-y': cy.toFixed(1),
              class: 'neighbor-caption',
            },
            this.grpNeighbors
          );
          lbl.dataset.rawName = item.title;
          lbl.textContent = this._mapText(this.trTerm(item.title));
        }
      }
      this._invalidateTypographyLayout();
      this._rescaleSvgTypography();
    }

    // ---------------- Historical Layers ----------------
    _resolvePhase(dynasty, year) {
      if (!dynasty.phases) return null;
      return (
        dynasty.phases.find((ph) => year < ph.until) ||
        dynasty.phases[dynasty.phases.length - 1]
      );
    }

    _resolveSnapKey(dynasty, year) {
      const ph = this._resolvePhase(dynasty, year);
      return ph ? ph.snap : `s_${dynasty.key}`;
    }

    _isPhaseChangeYear(dynasty, year) {
      if (!dynasty || year == null) return false;
      if (year === dynasty.fromYear || year === dynasty.toYear) return true;
      const phases = dynasty.phases || [];
      for (let i = 0; i < phases.length - 1; i++) {
        if (phases[i].until === year) return true;
      }
      return false;
    }

    _fetchSnapshot(snapKey) {
      if (this.snapshotCache[snapKey]) return this.snapshotCache[snapKey];
      if (this.snapshots && this.snapshots[snapKey]) {
        this.snapshotCache[snapKey] = Promise.resolve(this.snapshots[snapKey]);
        return this.snapshotCache[snapKey];
      }
      const dynastyKey = this._dynastyKeyForSnap(snapKey);
      const loader =
        dynastyKey && dynastyKey !== 'prc' && !this._fullSnapshotsLoaded
          ? this._ensureDynastySnapshots(dynastyKey, snapKey)
          : this._ensureFullSnapshots();
      return loader.then(() => {
        const embedded = this.snapshots && this.snapshots[snapKey];
        if (embedded) {
          this.snapshotCache[snapKey] = Promise.resolve(embedded);
          return embedded;
        }
        return { polities: [], prefectures: [], regions: [], note: '', caption: '' };
      });
    }

    _linkedBootYear() {
      if (typeof location === 'undefined' || typeof this._parseYearList !== 'function') return null;
      const raw = new URLSearchParams(location.search).get('year');
      const years = raw ? this._parseYearList(raw) : [];
      return years.length ? years[0] : null;
    }

    // Until a snapshot arrives (the full bundle loads after first paint), hide the borders and key
    // instead of leaving another era's on screen. _renderPolitiesAndPrefectures shows them again.
    _markAwaitingSnapshot(snapKey) {
      if (this.snapshots && this.snapshots[snapKey]) return;
      if (this.svg && this.svg.classList) this.svg.classList.add('is-awaiting-snapshot');
      if (this.mapKey && this.mapKey.classList) this.mapKey.classList.add('is-awaiting-snapshot');
    }

    _withSnapshot(snapKey, cb) {
      if (this.snapshots && this.snapshots[snapKey]) {
        const snap = this.snapshots[snapKey];
        if (!this.snapshotCache[snapKey]) {
          this.snapshotCache[snapKey] = Promise.resolve(snap);
        }
        cb(snap, false);
        return;
      }
      this._fetchSnapshot(snapKey).then((snap) => {
        if (!(this.snapshots && this.snapshots[snapKey]) && this.activeSnapKey === snapKey) {
          this.activeSnapKey = null;
        }
        cb(snap, true);
      });
    }

    _renderDynasty(dynasty, prevSnap = null) {
      document.documentElement.style.setProperty('--dynasty-accent', dynasty.tint);
      if (this.svg && dynasty && dynasty.key) {
        if (this.svg.dataset) {
          this.svg.dataset.dynasty = dynasty.key;
        }
        if (typeof this.svg.setAttribute === 'function') {
          this.svg.setAttribute('data-dynasty', dynasty.key);
        }
      }
      if (this.grpGhostDiff) this.grpGhostDiff.innerHTML = '';
      this._renderSettlements(dynasty);
      this._renderCorridors();
      this._renderMilestones(dynasty);
      const snapKey = this._resolveSnapKey(dynasty, this.year);
      this.activeSnapKey = snapKey;
      this._markAwaitingSnapshot(snapKey);
      this._withSnapshot(snapKey, (snap, fromAsync) => {
        if (this.dynasties[this.dynastyIdx] !== dynasty || this._resolveSnapKey(dynasty, this.year) !== snapKey) {
          return;
        }
        this._renderPolitiesAndPrefectures(dynasty, snap);
        if (fromAsync) {
          if (!this.activePerson && !this.isScrubbing) {
            this._syncAutoMilestoneBalloon(dynasty);
          }
          this._syncScrubberUi();
        }
        if (!this.playing && !this.isScrubbing && !this.activePerson && prevSnap && prevSnap !== snap) {
          this._renderGhostDiff(prevSnap, 'fade');
        }
      });
    }

    _setHoveredPrefecture(el) {
      if (this._hoveredPrefEl === el) return;
      if (this._hoveredPrefEl && this._hoveredPrefEl.classList) {
        this._hoveredPrefEl.classList.remove('is-hovered');
      }
      this._hoveredPrefEl = el || null;
      if (this._hoveredPrefEl && this._hoveredPrefEl.classList) {
        this._hoveredPrefEl.classList.add('is-hovered');
      }
    }

    _clearHoveredPrefecture() {
      if (this._hoveredPrefEl && this._hoveredPrefEl.classList) {
        this._hoveredPrefEl.classList.remove('is-hovered');
      }
      this._hoveredPrefEl = null;
    }

    // Single deduplicated mesh reproducing smoothRingToSvgPath geometry so
    // idle .prefecture-shape elements need no GPU fill or stroke passes.
    _buildPrefectureBoundaryPath(prefs) {
      if (!Array.isArray(prefs) || !prefs.length) return '';
      const cached = PREF_BOUNDARY_MESH_CACHE.get(prefs);
      if (cached !== undefined) return cached;
      const ptKey = (pt) =>
        (Math.round(pt[0] * 100) + 20000) * 65536 + (Math.round(pt[1] * 100) + 10000);
      const seen = new Set();
      let d = '';
      let penX = '';
      let penY = '';
      const emitLine = (x1, y1, x2, y2) => {
        const x1s = x1.toFixed(1);
        const y1s = y1.toFixed(1);
        const x2s = x2.toFixed(1);
        const y2s = y2.toFixed(1);
        if (x1s === x2s && y1s === y2s) return;
        if (x1s !== penX || y1s !== penY) {
          d += `M${x1s} ${y1s}`;
        }
        d += `L${x2s} ${y2s}`;
        penX = x2s;
        penY = y2s;
      };
      for (const pref of prefs) {
        if (!pref || !pref.shape) continue;
        const coords = pref.shape.coordinates;
        const polys = pref.shape.type === 'Polygon' ? [coords] : coords || [];
        for (const poly of polys) {
          if (!poly) continue;
          for (let rIdx = 0; rIdx < poly.length; rIdx++) {
            const rawRing = poly[rIdx];
            if (!rawRing || rawRing.length < 3) continue;
            const ring = this.projector._orientRing(rawRing, rIdx > 0);
            let n = ring.length;
            if (
              n > 3 &&
              Math.abs(ring[0][0] - ring[n - 1][0]) < 1e-6 &&
              Math.abs(ring[0][1] - ring[n - 1][1]) < 1e-6
            ) {
              n--;
            }
            if (n < 3) {
              for (let i = 0; i < ring.length - 1; i++) {
                const k1 = ptKey(ring[i]);
                const k2 = ptKey(ring[i + 1]);
                if (k1 === k2) continue;
                const ek = k1 < k2 ? `E${k1}|${k2}` : `E${k2}|${k1}`;
                if (seen.has(ek)) continue;
                seen.add(ek);
                const [x1, y1] = this.projector.toScreen(ring[i][0], ring[i][1]);
                const [x2, y2] = this.projector.toScreen(ring[i + 1][0], ring[i + 1][1]);
                emitLine(x1, y1, x2, y2);
              }
              continue;
            }
            const pts = new Array(n);
            const keys = new Float64Array(n);
            for (let i = 0; i < n; i++) {
              pts[i] = this.projector.toScreen(ring[i][0], ring[i][1]);
              keys[i] = ptKey(ring[i]);
            }
            const sx = new Float64Array(n);
            const sy = new Float64Array(n);
            const ex = new Float64Array(n);
            const ey = new Float64Array(n);
            const curved = new Uint8Array(n);
            for (let i = 0; i < n; i++) {
              const p0 = pts[i];
              const p1 = pts[(i + 1) % n];
              const dx = p1[0] - p0[0];
              const dy = p1[1] - p0[1];
              const len = Math.hypot(dx, dy);
              if (len >= 1.6) {
                const t = Math.min(0.28, 4.2 / len);
                sx[i] = p0[0] + dx * t;
                sy[i] = p0[1] + dy * t;
                ex[i] = p1[0] - dx * t;
                ey[i] = p1[1] - dy * t;
                curved[i] = 1;
              } else {
                sx[i] = p0[0];
                sy[i] = p0[1];
                ex[i] = p1[0];
                ey[i] = p1[1];
              }
            }
            for (let i = 0; i < n; i++) {
              const next = (i + 1) % n;
              const k0 = keys[i];
              const k1 = keys[next];
              if (curved[i] && k0 !== k1) {
                const ek = k0 < k1 ? `E${k0}|${k1}` : `E${k1}|${k0}`;
                if (!seen.has(ek)) {
                  seen.add(ek);
                  emitLine(sx[i], sy[i], ex[i], ey[i]);
                }
              }
              if (curved[i] && curved[next]) {
                const k2 = keys[(next + 1) % n];
                const qa = k0 < k2 ? `${k0}|${k2}` : `${k2}|${k0}`;
                const qk = `Q${k1}|${qa}`;
                if (!seen.has(qk)) {
                  seen.add(qk);
                  const x1s = ex[i].toFixed(1);
                  const y1s = ey[i].toFixed(1);
                  const x2s = sx[next].toFixed(1);
                  const y2s = sy[next].toFixed(1);
                  if (x1s !== penX || y1s !== penY) {
                    d += `M${x1s} ${y1s}`;
                  }
                  d += `Q${pts[next][0].toFixed(1)} ${pts[next][1].toFixed(1)} ${x2s} ${y2s}`;
                  penX = x2s;
                  penY = y2s;
                }
              } else if (!curved[i] && !curved[next]) {
                if (k0 !== k1) {
                  const ek = k0 < k1 ? `E${k0}|${k1}` : `E${k1}|${k0}`;
                  if (!seen.has(ek)) {
                    seen.add(ek);
                    emitLine(sx[i], sy[i], sx[next], sy[next]);
                  }
                }
              } else {
                const cx0 = curved[i] ? ex[i] : sx[i];
                const cy0 = curved[i] ? ey[i] : sy[i];
                const aTag = `${cx0.toFixed(1)},${cy0.toFixed(1)}`;
                const bTag = `${sx[next].toFixed(1)},${sy[next].toFixed(1)}`;
                if (aTag !== bTag) {
                  const sk = aTag < bTag ? `S${aTag}|${bTag}` : `S${bTag}|${aTag}`;
                  if (!seen.has(sk)) {
                    seen.add(sk);
                    emitLine(cx0, cy0, sx[next], sy[next]);
                  }
                }
              }
            }
          }
        }
      }
      PREF_BOUNDARY_MESH_CACHE.set(prefs, d);
      return d;
    }

    _renderPrefecturesLayer(snap) {
      if (!this.grpPrefectures || !snap) return;
      const prefs = snap.prefectures || null;
      const canReusePrefs = Boolean(
        this._prefShapesGroup &&
          this._prefShapesGroup.parentNode === this.grpPrefectures &&
          this._renderedPrefecturesRef === prefs
      );
      if (!canReusePrefs) {
        this.grpPrefectures.innerHTML = '';
        const prefGroup = this._svgNode('g', {}, this.grpPrefectures);
        const meshD = this._buildPrefectureBoundaryPath(prefs);
        if (meshD) {
          this._svgNode('path', { d: meshD, class: 'prefecture-boundary-mesh' }, prefGroup);
        }
        for (const pref of prefs || []) {
          const path = this._svgNode(
            'path',
            { d: this.projector.shapeToSvgPath(pref.shape), class: 'prefecture-shape' },
            prefGroup
          );
          path.dataset.prefTitle = pref.title;
          path.dataset.prefCategory = pref.category;
        }
        this._prefShapesGroup = prefGroup;
        this._renderedPrefecturesRef = prefs;
        this._regOverlayGroup = this._svgNode('g', {}, this.grpPrefectures);
      } else if (this._regOverlayGroup && this._regOverlayGroup.parentNode === this.grpPrefectures) {
        this._regOverlayGroup.innerHTML = '';
      } else {
        this._regOverlayGroup = this._svgNode('g', {}, this.grpPrefectures);
      }

      const regGroup = this._regOverlayGroup;
      if (this.grpRegionLabels) this.grpRegionLabels.innerHTML = '';
      const regLabelParent = this.grpRegionLabels || regGroup;
      // Captions stay unclipped; only the lines and hover shapes are cut to the polities.
      const clipAttr = this._prefClipActive ? { 'clip-path': 'url(#prefecture-clip)' } : {};
      const shapesGroup = this._prefShapesGroup;
      if (shapesGroup && typeof shapesGroup.setAttribute === 'function') {
        if (this._prefClipActive) shapesGroup.setAttribute('clip-path', 'url(#prefecture-clip)');
        else if (typeof shapesGroup.removeAttribute === 'function') shapesGroup.removeAttribute('clip-path');
      }
      const regBoundaryPath = this._buildRegionBoundaryPath(snap);
      if (regBoundaryPath) {
        this._svgNode(
          'path',
          { d: regBoundaryPath, class: 'region-shape-casing', ...clipAttr },
          regGroup
        );
        this._svgNode(
          'path',
          { d: regBoundaryPath, class: 'region-shape', ...clipAttr },
          regGroup
        );
      }

      for (const reg of snap.regions || []) {
        if (reg.anchor && reg.title) {
          const isQiao = reg.category === '侨州';
          if (
            !isQiao &&
            snap._allowRegionAnchor &&
            !snap._allowRegionAnchor(reg.anchor[0], reg.anchor[1])
          ) {
            continue;
          }
          const [baseX, baseY] = this.projector.toScreen(reg.anchor[0], reg.anchor[1]);
          const rLbl = this._svgNode(
            'text',
            {
              class: isQiao ? 'region-caption is-qiaozhou' : 'region-caption',
              'data-x': baseX.toFixed(1),
              'data-y': baseY.toFixed(1),
              'data-base-x': baseX.toFixed(1),
              'data-base-y': baseY.toFixed(1),
            },
            regLabelParent
          );
          rLbl._regShape = reg.shape;
          rLbl.textContent = this._mapText(
            isQiao
              ? this.locale === 'en'
                ? `${this.trTerm(reg.title)} (Emigre)`
                : this._zh(`${reg.title}·侨`)
              : this.trTerm(reg.title)
          );
        }
      }
    }

    _materializeDeferredPrefectures() {
      if (!this._deferredPrefectureSnap || !this.grpPrefectures) return false;
      const snap = this._deferredPrefectureSnap;
      this._deferredPrefectureSnap = null;
      this._renderPrefecturesLayer(snap);
      if (typeof this._syncTracedPrefecture === 'function') this._syncTracedPrefecture();
      this._typoDirty = true;
      return true;
    }

    _renderPolitiesAndPrefectures(dynasty, snap) {
      if (this.svg && this.svg.classList) this.svg.classList.remove('is-awaiting-snapshot');
      if (this.mapKey && this.mapKey.classList) this.mapKey.classList.remove('is-awaiting-snapshot');
      if (this._deferredLoadsHeld) this._releaseDeferredLoads();
      this._setPolityFocus(null);
      this._clearHoveredPrefecture();
      this.grpPolities.innerHTML = '';
      if (this.grpPolityLabels) this.grpPolityLabels.innerHTML = '';

      const polGroup = this._svgNode('g', {}, this.grpPolities);
      const polLabelParent = this.grpPolityLabels || polGroup;
      const zOrder = { neighbor: 0, main: 1, rival: 2, protectorate: 3 };
      const sorted = (snap.polities || [])
        .slice()
        .sort((a, b) => (zOrder[a.role] || 0) - (zOrder[b.role] || 0));
      const ownPaths = [];

      for (const pol of sorted) {
        const isN = pol.role === 'neighbor';
        const attrs = {
          d: this.projector.shapeToSvgPath(pol.shape),
          class: `polity-shape ${pol.role}`,
        };
        if (!isN) {
          attrs.fill = pol.tint;
          attrs.stroke = pol.tint;
          ownPaths.push(attrs.d);
        }
        const path = this._svgNode('path', attrs, polGroup);
        path.dataset.polityTitle = pol.title;
        path.dataset.polityRole = pol.role;

        if (pol.anchor) {
          for (const part of this._splitPolityLabelParts(pol)) {
            if (!part.coord) continue;
            const [cx, cy] = this.projector.toScreen(part.coord[0], part.coord[1]);
            const lbl = this._svgNode(
              'text',
              {
                class: `polity-caption ${pol.role}`,
                'data-x': cx.toFixed(1),
                'data-y': cy.toFixed(1),
                'data-base-x': cx.toFixed(1),
                'data-base-y': cy.toFixed(1),
              },
              polLabelParent
            );
            lbl._polShape = part.shape;
            lbl.dataset.polityTitle = pol.title;
            lbl.dataset.polityRole = pol.role;
            if (part.isSub) lbl.dataset.isSubCaption = '1';
            lbl.textContent = this._mapText(this.trTerm(pol.title));
          }
        }
      }
      // Prefectures and first-level regions come from a different base map than the polity
      // outlines, so their coastlines and outer edges disagree with the polity borders. Their
      // lines are clipped to the snapshot's own (non-neighbor) polities, which leaves the polity
      // outline as the only border and coastline drawn.
      this._prefClipActive = ownPaths.length > 0;
      const clipPath = this.prefClipPath;
      if (clipPath && typeof clipPath.setAttribute === 'function') clipPath.setAttribute('d', ownPaths.join(''));

      const prefHidden = Boolean(
        this.grpPrefectures &&
          this.grpPrefectures.classList &&
          this.grpPrefectures.classList.contains('is-hidden')
      );
      if (prefHidden) {
        if (this._prefShapesGroup || this._regOverlayGroup || this.grpPrefectures.firstChild) {
          this.grpPrefectures.innerHTML = '';
          this._prefShapesGroup = null;
          this._regOverlayGroup = null;
          this._renderedPrefecturesRef = null;
        }
        if (this.grpRegionLabels) this.grpRegionLabels.innerHTML = '';
        this._deferredPrefectureSnap = snap;
      } else {
        this._deferredPrefectureSnap = null;
        this._renderPrefecturesLayer(snap);
      }

      this.lastRenderedSnap = snap;
      if (this.activePolity || this.eraFocus) this._setPolityFocus(null);
      this._renderLegendBox(snap);
      if (!prefHidden && typeof this._syncTracedPrefecture === 'function') {
        this._syncTracedPrefecture();
      }
      this._rescaleSvgTypography();
    }

    _splitPolityLabelParts(pol) {
      if (!pol || !pol.anchor || pol.role === 'neighbor' || !pol.shape || pol.shape.type !== 'MultiPolygon') {
        return [{ coord: pol && pol.anchor, shape: pol && pol.shape, isSub: false }];
      }
      const coordsList = Array.isArray(pol.shape.coordinates) ? pol.shape.coordinates : [];
      if (coordsList.length <= 1) {
        return [{ coord: pol.anchor, shape: pol.shape, isSub: false }];
      }
      const ringArea = (ring) => {
        if (!Array.isArray(ring) || ring.length < 3) return 0;
        let a = 0;
        for (let i = 0; i < ring.length - 1; i++) {
          a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
        }
        return Math.abs(a * 0.5);
      };
      const parts = coordsList.map((coords) => ({
        coords,
        shape: { type: 'Polygon', coordinates: coords },
        area: ringArea(coords[0]),
      }));
      const primaryPart = parts.find((pt) =>
        MercatorProjector.pointInShape(pol.anchor[0], pol.anchor[1], pt.shape)
      );
      const out = [{ coord: pol.anchor, shape: primaryPart ? primaryPart.shape : pol.shape, isSub: false }];
      if (!pol.title || pol.title.length > 4) return out;
      const maxArea = Math.max(...parts.map((pt) => pt.area));
      for (const pt of parts) {
        if (pt === primaryPart || pt.area < 1.6 || pt.area < maxArea * 0.28) continue;
        const ring = pt.coords[0];
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < ring.length; i++) {
          const [rx, ry] = ring[i];
          if (rx < minX) minX = rx;
          if (rx > maxX) maxX = rx;
          if (ry < minY) minY = ry;
          if (ry > maxY) maxY = ry;
        }
        const distToRing = (px, py) => {
          let best = Infinity;
          for (let i = 0; i < ring.length - 1; i++) {
            const [x1, y1] = ring[i];
            const [x2, y2] = ring[i + 1];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len2 = dx * dx + dy * dy || 1e-12;
            const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
            const d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
            if (d < best) best = d;
          }
          return best;
        };
        let bestPt = null;
        let bestDist = -1;
        const gridN = 7;
        for (let ix = 1; ix < gridN; ix++) {
          for (let iy = 1; iy < gridN; iy++) {
            const px = minX + ((maxX - minX) * ix) / gridN;
            const py = minY + ((maxY - minY) * iy) / gridN;
            if (!MercatorProjector.pointInShape(px, py, pt.shape)) continue;
            const d = distToRing(px, py);
            if (d > bestDist) {
              bestDist = d;
              bestPt = [px, py];
            }
          }
        }
        if (bestPt && Math.hypot(bestPt[0] - pol.anchor[0], bestPt[1] - pol.anchor[1]) >= 2.2) {
          out.push({ coord: bestPt, shape: pt.shape, isSub: true });
        }
      }
      return out;
    }

    _buildRegionBoundaryPath(snap) {
      if (!snap || snap._skipRegionBoundaryStroke || !Array.isArray(snap.regions) || !snap.regions.length) {
        return '';
      }
      if (snap._cachedRegionBoundaryPath !== undefined) {
        return snap._cachedRegionBoundaryPath;
      }

      const polRings = [];
      const polList = snap.polities || [];
      const polAreas = polList.map(() => 0);
      let gMinX = Infinity,
        gMaxX = -Infinity,
        gMinY = Infinity,
        gMaxY = -Infinity;
      let totalSegs = 0;
      for (let pIdx = 0; pIdx < polList.length; pIdx++) {
        const pol = polList[pIdx];
        if (!pol || pol.role === 'neighbor' || !pol.shape) continue;
        const coords = pol.shape.coordinates;
        const polys = pol.shape.type === 'Polygon' ? [coords] : coords || [];
        for (const poly of polys) {
          const ring = poly && poly[0];
          if (!ring || ring.length < 3) continue;
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
          let area2 = 0;
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const x = ring[i][0],
              y = ring[i][1];
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            area2 += ring[j][0] * y - x * ring[j][1];
          }
          polAreas[pIdx] += Math.abs(area2) * 0.5;
          if (minX < gMinX) gMinX = minX;
          if (maxX > gMaxX) gMaxX = maxX;
          if (minY < gMinY) gMinY = minY;
          if (maxY > gMaxY) gMaxY = maxY;
          totalSegs += ring.length - 1;
          polRings.push({ pIdx, minX, maxX, minY, maxY, ring, yBins: null, yScale: 0 });
        }
      }
      const allCommanderyRegions = snap.regions.every(
        (r) => r && r.title && (r.title.endsWith('郡') || r.title.includes('内史'))
      );
      const hasLargePolity = !allCommanderyRegions && polAreas.some((a) => a >= 35);
      const isMultiRegime = !allCommanderyRegions && polList.filter((p) => p && p.role !== 'neighbor').length >= 4;
      const borderMargin = isMultiRegime ? 0.55 : 0.16;

      // Exact ray-casting with tight y-bins (no borderMargin bloat) for boundary-crossed cells
      // and _allowRegionAnchor calls after the temporary 2D grids are released.
      const rawFindPolIdx = (x, y) => {
        for (let rIdx = 0; rIdx < polRings.length; rIdx++) {
          const b = polRings[rIdx];
          if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) continue;
          const ring = b.ring;
          let edges = null;
          if (ring.length >= 32 && b.maxY > b.minY) {
            if (!b.yBins) {
              const bc = 64;
              const bins = Array.from({ length: bc }, () => []);
              const sc = bc / (b.maxY - b.minY);
              for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
                const y1 = ring[i][1],
                  y2 = ring[j][1];
                if (y1 === y2) continue;
                const lo = Math.max(0, Math.floor((Math.min(y1, y2) - b.minY) * sc) - 1);
                const hi = Math.min(bc - 1, Math.floor((Math.max(y1, y2) - b.minY) * sc) + 1);
                for (let k = lo; k <= hi; k++) bins[k].push(i);
              }
              b.yBins = bins;
              b.yScale = sc;
            }
            edges = b.yBins[Math.max(0, Math.min(63, Math.floor((y - b.minY) * b.yScale)))];
          }
          let inside = false;
          if (edges) {
            for (let k = 0; k < edges.length; k++) {
              const i = edges[k],
                j = i === 0 ? ring.length - 1 : i - 1;
              const yi = ring[i][1],
                yj = ring[j][1];
              if ((yi > y) !== (yj > y)) {
                const xi = ring[i][0],
                  xj = ring[j][0];
                if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
              }
            }
          } else {
            for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
              const yi = ring[i][1],
                yj = ring[j][1];
              if ((yi > y) !== (yj > y)) {
                const xi = ring[i][0],
                  xj = ring[j][0];
                if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
              }
            }
          }
          if (inside) return b.pIdx;
        }
        return -1;
      };
      const allowPolIdx = (pIdx) => {
        if (pIdx < 0) return false;
        const pol = polList[pIdx];
        if (!pol) return false;
        if (hasLargePolity && pol.role === 'rival' && polAreas[pIdx] < 35) return false;
        return true;
      };
      Object.defineProperty(snap, '_allowRegionAnchor', {
        value: (x, y) => !polRings.length || allowPolIdx(rawFindPolIdx(x, y)),
        writable: true,
        enumerable: false,
        configurable: true,
      });

      // 2D uniform-cell PIP grid: cells untouched by any polity edge share a single pIdx (-2 = unvisited, -3 = mixed).
      let pipGrid = null;
      let pipCols = 0,
        pipRows = 0,
        pipInvW = 0,
        pipInvH = 0;
      if (polRings.length && gMaxX > gMinX && gMaxY > gMinY) {
        pipCols = 64;
        pipRows = 64;
        pipInvW = pipCols / (gMaxX - gMinX);
        pipInvH = pipRows / (gMaxY - gMinY);
        pipGrid = new Int16Array(pipCols * pipRows).fill(-2);
        const eps = 1e-7;
        for (let rIdx = 0; rIdx < polRings.length; rIdx++) {
          const ring = polRings[rIdx].ring;
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const xi = ring[i][0],
              yi = ring[i][1],
              xj = ring[j][0],
              yj = ring[j][1];
            const cx0 = Math.max(0, Math.floor((Math.min(xi, xj) - eps - gMinX) * pipInvW));
            const cx1 = Math.min(pipCols - 1, Math.floor((Math.max(xi, xj) + eps - gMinX) * pipInvW));
            const cy0 = Math.max(0, Math.floor((Math.min(yi, yj) - eps - gMinY) * pipInvH));
            const cy1 = Math.min(pipRows - 1, Math.floor((Math.max(yi, yj) + eps - gMinY) * pipInvH));
            for (let cy = cy0; cy <= cy1; cy++) {
              const rowOff = cy * pipCols;
              for (let cx = cx0; cx <= cx1; cx++) pipGrid[rowOff + cx] = -3;
            }
          }
        }
      }
      const pointPolities = new Map();
      const findPolIdx = (x, y) => {
        if (x < gMinX || x > gMaxX || y < gMinY || y > gMaxY) return -1;
        if (pipGrid) {
          const cx = Math.max(0, Math.min(pipCols - 1, Math.floor((x - gMinX) * pipInvW)));
          const cy = Math.max(0, Math.min(pipRows - 1, Math.floor((y - gMinY) * pipInvH)));
          const cellIdx = cy * pipCols + cx;
          const state = pipGrid[cellIdx];
          if (state >= -1) return state;
          if (state === -2) {
            const res = rawFindPolIdx(x, y);
            pipGrid[cellIdx] = res;
            return res;
          }
        }
        const key = `${x},${y}`;
        const hit = pointPolities.get(key);
        if (hit !== undefined) return hit;
        const res = rawFindPolIdx(x, y);
        pointPolities.set(key, res);
        return res;
      };

      // 2D spatial segment grid for nearPolityBorder: interior points > borderMargin from any edge return false in O(1).
      let bGrid = null,
        bCols = 0,
        bRows = 0,
        bMinX = 0,
        bMinY = 0,
        bInvCell = 0;
      let segX1 = null,
        segY1 = null,
        segDX = null,
        segDY = null,
        segLen2 = null,
        segMinX = null,
        segMaxX = null,
        segMinY = null,
        segMaxY = null;
      if (hasLargePolity && polRings.length && totalSegs > 0) {
        const cellSize = Math.max(borderMargin, 0.5);
        bInvCell = 1 / cellSize;
        bMinX = gMinX - borderMargin - 1e-6;
        bMinY = gMinY - borderMargin - 1e-6;
        const bMaxX = gMaxX + borderMargin + 1e-6;
        const bMaxY = gMaxY + borderMargin + 1e-6;
        bCols = Math.max(1, Math.ceil((bMaxX - bMinX) * bInvCell));
        bRows = Math.max(1, Math.ceil((bMaxY - bMinY) * bInvCell));
        bGrid = new Array(bCols * bRows);
        segX1 = new Float64Array(totalSegs);
        segY1 = new Float64Array(totalSegs);
        segDX = new Float64Array(totalSegs);
        segDY = new Float64Array(totalSegs);
        segLen2 = new Float64Array(totalSegs);
        segMinX = new Float64Array(totalSegs);
        segMaxX = new Float64Array(totalSegs);
        segMinY = new Float64Array(totalSegs);
        segMaxY = new Float64Array(totalSegs);
        let sIdx = 0;
        const pad = borderMargin + 1e-7;
        for (let rIdx = 0; rIdx < polRings.length; rIdx++) {
          const ring = polRings[rIdx].ring;
          for (let i = 0; i < ring.length - 1; i++) {
            const x1 = ring[i][0],
              y1 = ring[i][1];
            const x2 = ring[i + 1][0],
              y2 = ring[i + 1][1];
            const dx = x2 - x1,
              dy = y2 - y1;
            const mnX = x1 < x2 ? x1 : x2,
              mxX = x1 > x2 ? x1 : x2;
            const mnY = y1 < y2 ? y1 : y2,
              mxY = y1 > y2 ? y1 : y2;
            segX1[sIdx] = x1;
            segY1[sIdx] = y1;
            segDX[sIdx] = dx;
            segDY[sIdx] = dy;
            segLen2[sIdx] = dx * dx + dy * dy;
            segMinX[sIdx] = mnX;
            segMaxX[sIdx] = mxX;
            segMinY[sIdx] = mnY;
            segMaxY[sIdx] = mxY;
            const cx0 = Math.max(0, Math.floor((mnX - pad - bMinX) * bInvCell));
            const cx1 = Math.min(bCols - 1, Math.floor((mxX + pad - bMinX) * bInvCell));
            const cy0 = Math.max(0, Math.floor((mnY - pad - bMinY) * bInvCell));
            const cy1 = Math.min(bRows - 1, Math.floor((mxY + pad - bMinY) * bInvCell));
            for (let cy = cy0; cy <= cy1; cy++) {
              const rowOff = cy * bCols;
              for (let cx = cx0; cx <= cx1; cx++) {
                const ci = rowOff + cx;
                if (!bGrid[ci]) bGrid[ci] = [sIdx];
                else bGrid[ci].push(sIdx);
              }
            }
            sIdx++;
          }
        }
      }
      const nearPolityBorder = (x, y, margin) => {
        if (!bGrid) return false;
        if (x < gMinX - margin || x > gMaxX + margin || y < gMinY - margin || y > gMaxY + margin) return false;
        const cx = Math.floor((x - bMinX) * bInvCell);
        const cy = Math.floor((y - bMinY) * bInvCell);
        if (cx < 0 || cx >= bCols || cy < 0 || cy >= bRows) return false;
        const bucket = bGrid[cy * bCols + cx];
        if (!bucket) return false;
        const m2 = margin * margin;
        for (let k = 0; k < bucket.length; k++) {
          const s = bucket[k];
          if (x < segMinX[s] - margin || x > segMaxX[s] + margin || y < segMinY[s] - margin || y > segMaxY[s] + margin) {
            continue;
          }
          const dx = segDX[s],
            dy = segDY[s],
            len2 = segLen2[s];
          let t = len2 > 1e-12 ? ((x - segX1[s]) * dx + (y - segY1[s]) * dy) / len2 : 0;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const px = segX1[s] + t * dx - x,
            py = segY1[s] + t * dy - y;
          if (px * px + py * py < m2) return true;
        }
        return false;
      };

      const ptKey = (pt) => `${pt[0].toFixed(2)},${pt[1].toFixed(2)}`;

      // Adjacent phases frequently share the same administrative regions.
      // Keep only the latest topology, so visiting history does not accumulate
      // edge maps. Polity-dependent filtering still runs for every snapshot.
      let topology = this._regionBoundaryTopology;
      if (!topology || topology.regions !== snap.regions) {
        const allRingEdges = [];
        const regEdgeCounts = new Map();
        for (const reg of snap.regions) {
          if (!reg || !reg.shape) continue;
          const coords = reg.shape.coordinates;
          const polys = reg.shape.type === 'Polygon' ? [coords] : coords || [];
          for (const poly of polys) {
            for (const ring of poly || []) {
              if (!ring || ring.length < 2) continue;
              const keys = new Array(ring.length - 1);
              let prevK = ptKey(ring[0]);
              for (let i = 0; i < ring.length - 1; i++) {
                const curK = ptKey(ring[i + 1]);
                const ek = prevK < curK ? `${prevK}|${curK}` : `${curK}|${prevK}`;
                prevK = curK;
                keys[i] = ek;
                regEdgeCounts.set(ek, (regEdgeCounts.get(ek) || 0) + 1);
              }
              allRingEdges.push({ ring, keys });
            }
          }
        }
        const rings = [];
        for (const { ring, keys } of allRingEdges) {
          const edges = [];
          for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            if ((regEdgeCounts.get(key) || 0) >= 2) edges.push({ p1: ring[i], p2: ring[i + 1], key });
            else if (edges.length && edges[edges.length - 1] !== null) edges.push(null);
          }
          if (edges.length) rings.push(edges);
        }
        topology = this._regionBoundaryTopology = { regions: snap.regions, rings };
      }

      const seenEdges = new Set();
      let d = '';
      for (const edges of topology.rings) {
        let penX = NaN;
        let penY = NaN;
        let prevPt = null;
        let prevPol = -2;
        let prevNear38 = -1;
        for (const edge of edges) {
          if (!edge || seenEdges.has(edge.key)) {
            penX = NaN;
            penY = NaN;
            prevPt = null;
            continue;
          }
          const { p1, p2, key: ek } = edge;
          const mx = (p1[0] + p2[0]) * 0.5;
          const my = (p1[1] + p2[1]) * 0.5;
          const pIdxM = polRings.length ? findPolIdx(mx, my) : 0;
          if (polRings.length) {
            if (!allowPolIdx(pIdxM)) {
              penX = NaN;
              penY = NaN;
              prevPt = null;
              continue;
            }
            const pol1 = p1 === prevPt ? prevPol : findPolIdx(p1[0], p1[1]);
            if (pol1 !== pIdxM) {
              penX = NaN;
              penY = NaN;
              prevPt = p2;
              prevPol = findPolIdx(p2[0], p2[1]);
              prevNear38 = -1;
              continue;
            }
            const pol2 = findPolIdx(p2[0], p2[1]);
            if (pol2 !== pIdxM) {
              penX = NaN;
              penY = NaN;
              prevPt = p2;
              prevPol = pol2;
              prevNear38 = -1;
              continue;
            }
            if (hasLargePolity) {
              if (nearPolityBorder(mx, my, borderMargin)) {
                penX = NaN;
                penY = NaN;
                prevPt = p2;
                prevPol = pol2;
                prevNear38 = -1;
                continue;
              }
              if (isMultiRegime) {
                const n1 = p1 === prevPt && prevNear38 >= 0 ? prevNear38 === 1 : nearPolityBorder(p1[0], p1[1], 0.38);
                if (n1) {
                  penX = NaN;
                  penY = NaN;
                  prevPt = p2;
                  prevPol = pol2;
                  prevNear38 = -1;
                  continue;
                }
                const n2 = nearPolityBorder(p2[0], p2[1], 0.38);
                prevPt = p2;
                prevPol = pol2;
                prevNear38 = n2 ? 1 : 0;
                if (n2) {
                  penX = NaN;
                  penY = NaN;
                  continue;
                }
              } else {
                prevPt = p2;
                prevPol = pol2;
                prevNear38 = -1;
              }
            } else {
              prevPt = p2;
              prevPol = pol2;
              prevNear38 = -1;
            }
          }
          seenEdges.add(ek);
          const [x1, y1] = this.projector.toScreen(p1[0], p1[1]);
          const [x2, y2] = this.projector.toScreen(p2[0], p2[1]);
          if (Math.hypot(x2 - x1, y2 - y1) < 0.05) continue;
          if (x1 !== penX || y1 !== penY) {
            d += `M${x1.toFixed(1)} ${y1.toFixed(1)}`;
          }
          d += `L${x2.toFixed(1)} ${y2.toFixed(1)}`;
          penX = x2;
          penY = y2;
        }
      }

      // The label-anchor predicate outlives this build; retain no point cache.
      pointPolities.clear();
      Object.defineProperty(snap, '_cachedRegionBoundaryPath', {
        value: d,
        writable: true,
        enumerable: false,
        configurable: true,
      });
      return d;
    }

    _isSettlementCapital(item, year) {
      if (!item || !item.isCapital) return false;
      if (!Array.isArray(item.capitalPeriods) || !item.capitalPeriods.length) return true;
      return item.capitalPeriods.some(([y0, y1]) => year >= y0 && year <= y1);
    }

    _passName(p, year = this.year, locale = this.locale) {
      if (!p) return '';
      if (Array.isArray(p.eraNames)) {
        for (const en of p.eraNames) {
          if (
            (en.from === undefined || year >= en.from) &&
            (en.until === undefined || year < en.until)
          ) {
            return locale === 'en' ? en.en || p.ancientEn : this._zh(en.zh || p.ancientZh);
          }
        }
      }
      return locale === 'en' ? p.ancientEn : this._zh(p.ancientZh);
    }

    _settlementAncient(item, year = this.year) {
      if (!item) return '';
      if (Array.isArray(item.eraNames)) {
        for (const en of item.eraNames) {
          if (
            (en.from === undefined || year >= en.from) &&
            (en.until === undefined || year < en.until)
          ) {
            return en.zh || item.ancient || '';
          }
        }
      }
      return item.ancient || '';
    }

    _settlementMask(dynasty, year) {
      const sMask = (dynasty.settlements || [])
        .map((item) => {
          if (
            (item.appear !== undefined && year < item.appear) ||
            (item.vanish !== undefined && year >= item.vanish)
          ) {
            return '0';
          }
          const base = this._isSettlementCapital(item, year) ? '2' : '1';
          return item.eraNames ? `${base}${this._settlementAncient(item, year)}` : base;
        })
        .join('');
      const pMask = HistoricalAtlasController.STRATEGIC_PASSES.map((p) =>
        (p.appear !== undefined && year < p.appear) ||
        (p.vanish !== undefined && year >= p.vanish)
          ? '0'
          : this._passName(p, year, 'zh')
      ).join('|');
      return `${sMask}:${pMask}`;
    }

    _renderSettlements(dynasty) {
      this.activeSettlementMask = this._settlementMask(dynasty, this.year);
      this.grpSettlements.innerHTML = '';
      const group = this._svgNode('g', {}, this.grpSettlements);
      // Paint order: Tier-2 secondary cities first (bottom), Tier-1 cities second, Capitals last (top)
      const activeList = (dynasty.settlements || [])
        .filter(
          (item) =>
            (item.appear === undefined || this.year >= item.appear) &&
            (item.vanish === undefined || this.year < item.vanish)
        )
        .sort((a, b) => {
          const rank = (s) => (this._isSettlementCapital(s, this.year) ? 2 : s.tier === 2 ? 0 : 1);
          return rank(a) - rank(b);
        });

      const showOnboardingTraceHint =
        !this.hasSeenTraceHint &&
        !this.activePerson &&
        !this.activeCustomRoute &&
        !this.challenge;
      const hintCapital = showOnboardingTraceHint
        ? activeList.find(
            (s) =>
              this._isSettlementCapital(s, this.year) &&
              dynasty.seat &&
              dynasty.seat.includes(this._settlementAncient(s, this.year).split(/[（(]/)[0])
          ) || activeList.find((s) => this._isSettlementCapital(s, this.year))
        : null;

      for (const item of activeList) {
        const [x, y] = this.projector.toScreen(item.coord[0], item.coord[1]);
        const isCapNow = this._isSettlementCapital(item, this.year);
        const ancientZh = this._settlementAncient(item, this.year);
        const isTier2 = item.tier === 2 && !isCapNow;
        const isHintCap = item === hintCapital;
        const isTracedCity =
          isTier2 &&
          Boolean(this.activeTrace) &&
          this.projector.greatCircleKm(this.activeTrace, item.coord) <= 28;
        const cls = isCapNow
          ? isHintCap
            ? 'settlement-node is-capital has-trace-hint'
            : 'settlement-node is-capital'
          : isTier2
            ? isTracedCity
              ? 'settlement-node is-tier2 is-trace-city'
              : 'settlement-node is-tier2'
            : 'settlement-node';
        const node = this._svgNode(
          'g',
          {
            class: cls,
            'data-x': x.toFixed(1),
            'data-y': y.toFixed(1),
          },
          group
        );
        node.dataset.ancient = ancientZh;
        node.dataset.modern = item.modern || '';
        node.dataset.remark = item.remark || '';
        node.dataset.lng = String(item.coord[0]);
        node.dataset.lat = String(item.coord[1]);
        node.dataset.prefAlign = item.align || 'r';
        if (item.align) node.dataset.explicitAlign = '1';
        node.dataset.tier = isCapNow ? '0' : isTier2 ? '2' : '1';

        if (isCapNow) {
          if (isHintCap) {
            this._svgNode('circle', { class: 'cap-breath-ring', r: 6.5 }, node);
            this._svgNode('circle', { class: 'cap-breath-ring is-delayed', r: 6.5 }, node);
          }
          this._svgNode('circle', { class: 'cap-ring', r: 4.5 }, node);
          this._svgNode('polygon', { class: 'dot', points: '0,-3.2 3.2,0 0,3.2 -3.2,0' }, node);
        } else if (isTier2) {
          this._svgNode('circle', { class: 'dot', r: 1.55 }, node);
        } else {
          this._svgNode('circle', { class: 'dot', r: 2.2 }, node);
        }

        const align = item.align || 'r';
        const anchor = align === 'l' ? 'end' : align === 'b' || align === 't' ? 'middle' : 'start';
        const dx = align === 'l' ? -5.5 : align === 'b' || align === 't' ? 0 : 5.5;
        const dy1 = align === 'b' ? 10.2 : align === 't' ? -4.8 : 3.0;
        node.dataset.appliedDir = align;

        const nameEl = this._svgNode(
          'text',
          { class: 'name', x: dx, y: dy1, 'text-anchor': anchor },
          node
        );
        nameEl.textContent = this._mapText(
          dynasty.key === 'roc' || dynasty.key === 'prc'
            ? this.trModernCity(ancientZh)
            : this.trTerm(ancientZh)
        );
      }

      // Render Strategic Passes (名关雄隘 · 天下锁钥): subtle crenellated pass markers
      if (dynasty.key !== 'prc') {
        const activePasses = HistoricalAtlasController.STRATEGIC_PASSES.filter(
          (p) =>
            (p.appear === undefined || this.year >= p.appear) &&
            (p.vanish === undefined || this.year < p.vanish)
        );
        for (const p of activePasses) {
          const [px, py] = this.projector.toScreen(p.coord[0], p.coord[1]);
          const hasNearMilestone = (dynasty.milestones || []).some(
            (m) =>
              Math.abs(m.year - this.year) <= 8 &&
              this._milestoneCoords(m).some((mc) => this.projector.greatCircleKm(p.coord, mc) <= 42)
          );
          const hasNearTrace =
            this.activeTrace && this.projector.greatCircleKm(p.coord, this.activeTrace) <= 32;
          const cls = [
            'settlement-node',
            'is-pass',
            hasNearMilestone || hasNearTrace ? 'is-pass-highlighted' : '',
            hasNearTrace ? 'is-pass-trace' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const pNode = this._svgNode(
            'g',
            {
              class: cls,
              'data-x': px.toFixed(1),
              'data-y': py.toFixed(1),
            },
            group
          );
          pNode.dataset.passKey = p.key;
          const passDisplay = this._passName(p, this.year, this.locale);
          pNode.dataset.ancient = passDisplay;
          pNode.dataset.modern = this.locale === 'en' ? p.modernEn : this._zh(p.modernZh);
          pNode.dataset.remark = this.locale === 'en' ? p.rangeEn : this._zh(p.rangeZh);
          pNode.dataset.chokepoint =
            (this.locale === 'en' ? p.chokepointEn : this._zh(p.chokepointZh || '')) || '';
          pNode.dataset.lng = String(p.coord[0]);
          pNode.dataset.lat = String(p.coord[1]);
          pNode.dataset.prefAlign = p.align || 'r';
          pNode.dataset.tier = 'pass';

          this._svgNode(
            'path',
            {
              class: 'pass-gate-icon',
              d: 'M-3.8,2.6 L-3.3,-0.9 L-3.3,-2.5 L-1.75,-2.5 L-1.75,-0.9 L-0.85,-0.9 L-0.85,-2.5 L0.85,-2.5 L0.85,-0.9 L1.75,-0.9 L1.75,-2.5 L3.3,-2.5 L3.3,-0.9 L3.8,2.6 L1.25,2.6 L1.25,1.1 A1.25,1.25 0 0,0 -1.25,1.1 L-1.25,2.6 Z',
            },
            pNode
          );
          const align = p.align || 'r';
          const anchor = align === 'l' ? 'end' : align === 'b' ? 'middle' : 'start';
          const dx = align === 'l' ? -5.6 : align === 'b' ? 0 : 5.6;
          const dy1 = align === 'b' ? 9.8 : align === 't' ? -4.5 : 2.8;
          const nameEl = this._svgNode(
            'text',
            { class: 'name pass-name', x: dx, y: dy1, 'text-anchor': anchor },
            pNode
          );
          nameEl.textContent = this._mapText(passDisplay);
        }
      }
      group.querySelectorAll('.settlement-node.is-capital').forEach((capNode) => {
        group.appendChild(capNode);
      });
      this._rescaleSvgTypography();
    }

    _activeCorridorsInYear(year = this.year) {
      return (this.corridors || []).filter(
        (c) => !c.span || (year >= c.span[0] && year <= c.span[1])
      );
    }

    _corridorGroupOf(corr) {
      return (corr && (corr.group || corr.kind)) || '';
    }

    _resolveCorridorGroupForKind(kind, year = this.year) {
      const active = this._activeCorridorsInYear(year);
      if (kind === 'road') {
        return active.some((c) => this._corridorGroupOf(c) === 'silk_land') ? 'silk_land' : 'zhidao';
      }
      if (kind === 'sea') return 'silk_sea';
      return kind;
    }

    _corridorGroupLabel(groupKey, isEn = this.locale === 'en') {
      if (groupKey === 'silk_land') return isEn ? 'Land Silk Road' : '陆上丝绸之路';
      if (groupKey === 'silk_sea') return isEn ? 'Maritime Silk Road' : '海上丝绸之路';
      if (groupKey === 'wall') return isEn ? 'Great Wall' : '长城';
      if (groupKey === 'canal') return isEn ? 'Grand Canal' : '大运河';
      if (groupKey === 'zhidao') return isEn ? 'Qin Direct Road' : '秦直道';
      return groupKey;
    }

    focusCorridorGroup(groupKey, { fitView = false } = {}) {
      if (!groupKey) return false;
      const chk = this._id('chk-corridors');
      if (chk && !chk.checked) {
        chk.checked = true;
        if (this.grpCorridors) this.grpCorridors.classList.remove('is-hidden');
        if (this.svg) this.svg.classList.remove('is-corridors-hidden');
      }
      const matched = this._activeCorridorsInYear().filter(
        (c) => this._corridorGroupOf(c) === groupKey
      );
      if (!matched.length) return false;
      if (
        (this.activePerson || this.activeTrace) &&
        typeof this.closeGenealogyCard === 'function'
      ) {
        this.closeGenealogyCard({ skipMilestoneRestore: true });
      }
      if (this.activeCustomRoute && typeof this.clearCustomRoute === 'function') {
        this.clearCustomRoute();
      }
      if (this.activePolity) this.closePolity();
      if (this.eraFocus) this.clearEraFocus();
      if (typeof this.closeMilestoneBalloon === 'function') this.closeMilestoneBalloon();

      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      this.activeCorridorFocus = { group: groupKey, kind: matched[0].kind };
      this._hoverCorridorFocus = null;
      this._syncCorridorFocusDom();
      if (fitView === 'auto') {
        const cam = this.camera;
        const pad = 24;
        let outOfView = !cam || !Number.isFinite(cam.x);
        if (!outOfView) {
          for (const corr of matched) {
            for (const seg of corr.segments || []) {
              for (const pt of seg || []) {
                const [sx, sy] = this.projector.toScreen(pt[0], pt[1]);
                if (
                  sx < cam.x + pad ||
                  sx > cam.x + cam.w - pad ||
                  sy < cam.y + pad ||
                  sy > cam.y + cam.h - pad
                ) {
                  outOfView = true;
                  break;
                }
              }
              if (outOfView) break;
            }
            if (outOfView) break;
          }
        }
        if (outOfView) this._fitCorridorGroupCamera(matched);
      } else if (fitView) {
        this._fitCorridorGroupCamera(matched);
      }
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      return true;
    }

    toggleCorridorFocus(groupKey, opts = {}) {
      if (this.activeCorridorFocus && this.activeCorridorFocus.group === groupKey) {
        this.clearCorridorFocus();
        return false;
      }
      return this.focusCorridorGroup(groupKey, opts);
    }

    clearCorridorFocus({ renderLegend = true } = {}) {
      const hadFocus = Boolean(this.activeCorridorFocus || this._hoverCorridorFocus);
      this.activeCorridorFocus = null;
      this._hoverCorridorFocus = null;
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      if (this.svg) this.svg.classList.remove('has-corridor-focus');
      if (this.grpCorridors) {
        this.grpCorridors.classList.remove('has-corridor-focus');
        this.grpCorridors
          .querySelectorAll('.is-focused')
          .forEach((el) => el.classList.remove('is-focused'));
      }
      if (this.grpCorridorNodes) this.grpCorridorNodes.innerHTML = '';
      if (hadFocus) {
        this._typoDirty = true;
        this._rescaleSvgTypography();
        if (renderLegend && this.lastRenderedSnap) {
          this._renderLegendBox(this.lastRenderedSnap);
        }
      }
    }

    _setCorridorHoverPreview(groupKey) {
      if (this.activeCorridorFocus) return;
      const next = groupKey || null;
      if (this._hoverCorridorFocus === next) return;
      this._hoverCorridorFocus = next;
      this._syncCorridorFocusDom();
    }

    _syncCorridorFocusDom() {
      const lockedGroup = this.activeCorridorFocus ? this.activeCorridorFocus.group : null;
      const targetGroup = lockedGroup || this._hoverCorridorFocus || null;
      if (this.svg) this.svg.classList.toggle('has-corridor-focus', Boolean(targetGroup));
      if (this.grpCorridors) {
        this.grpCorridors.classList.toggle('has-corridor-focus', Boolean(targetGroup));
        this.grpCorridors.querySelectorAll('.corridor-item').forEach((itemEl) => {
          const isMatch = Boolean(targetGroup && itemEl.dataset.corrGroup === targetGroup);
          itemEl.classList.toggle('is-focused', isMatch);
          itemEl
            .querySelectorAll('.corridor-casing, .corridor-line, .corridor-hit, .corridor-caption')
            .forEach((child) => child.classList.toggle('is-focused', isMatch));
        });
      }
      if (lockedGroup) {
        this._renderCorridorFocusNodes(lockedGroup);
      } else if (this.grpCorridorNodes) {
        const hadNodes = Boolean(this.grpCorridorNodes.firstChild);
        this.grpCorridorNodes.innerHTML = '';
        if (hadNodes) {
          this._typoDirty = true;
          this._rescaleSvgTypography();
        }
      }
    }

    _renderCorridorFocusNodes(groupKey) {
      if (!this.grpCorridorNodes) return;
      this.grpCorridorNodes.innerHTML = '';
      const active = this._activeCorridorsInYear()
        .filter((c) => this._corridorGroupOf(c) === groupKey)
        .sort((a, b) => {
          const spanLen = (c) => (Array.isArray(c.span) ? c.span[1] - c.span[0] : Infinity);
          return spanLen(a) - spanLen(b);
        });
      const deduped = [];
      for (const corr of active) {
        const corrTitle = this.corridorTitle(corr);
        for (const node of corr.nodes || []) {
          if (!node || !Array.isArray(node.coord)) continue;
          const existing = deduped.find(
            (d) => Math.hypot(d.coord[0] - node.coord[0], d.coord[1] - node.coord[1]) < 0.15
          );
          if (existing) {
            if (node.role === 'hub' && existing.role !== 'hub') {
              existing.role = 'hub';
            }
            continue;
          }
          deduped.push({
            ...node,
            kind: corr.kind,
            corrTitle,
          });
        }
      }
      if (!deduped.length) {
        this._typoDirty = true;
        this._rescaleSvgTypography();
        return;
      }
      // Sort hubs first so key cities claim clean label positions before intermediate stations.
      deduped.sort((a, b) => (b.role === 'hub' ? 1 : 0) - (a.role === 'hub' ? 1 : 0));
      const isEn = this.locale === 'en';
      const nodesGroup = this._svgNode('g', {}, this.grpCorridorNodes);
      const labelsGroup = this._svgNode('g', {}, this.grpCorridorNodes);
      for (const node of deduped) {
        const [sx, sy] = this.projector.toScreen(node.coord[0], node.coord[1]);
        const sxStr = sx.toFixed(1);
        const syStr = sy.toFixed(1);
        const isHub = node.role === 'hub';
        const displayName = isEn ? node.en || this.trTerm(node.name) : this._mapText(node.name);
        const g = this._svgNode(
          'g',
          {
            class: `corridor-node ${node.kind}${isHub ? ' is-hub' : ''}`,
            'data-x': sxStr,
            'data-y': syStr,
            'data-lng': node.coord[0],
            'data-lat': node.coord[1],
            'data-raw-name': node.name,
            'data-name': displayName,
            'data-name-en': node.en || '',
            'data-modern': node.modern || '',
            'data-modern-en': node.modernEn || '',
            'data-corr-title': node.corrTitle || '',
          },
          nodesGroup
        );
        this._svgNode('circle', { class: 'cn-hit', r: '8.5', cx: '0', cy: '0' }, g);
        if (isHub) {
          this._svgNode('circle', { class: 'cn-hub-ring', r: '5.1', cx: '0', cy: '0' }, g);
        }
        this._svgNode(
          'circle',
          { class: 'cn-dot', r: isHub ? '3.2' : '2.4', cx: '0', cy: '0' },
          g
        );
        const lbl = this._svgNode(
          'text',
          {
            class: `corridor-node-label ${node.kind}${isHub ? ' is-hub' : ''}`,
            'data-base-x': sxStr,
            'data-base-y': syStr,
            'data-x': sxStr,
            'data-y': syStr,
            'data-is-hub': isHub ? '1' : '0',
          },
          labelsGroup
        );
        lbl.textContent = displayName;
      }
      this._typoDirty = true;
      this._rescaleSvgTypography();
    }

    _fitCorridorGroupCamera(corridors) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const corr of corridors || []) {
        for (const seg of corr.segments || []) {
          for (const pt of seg || []) {
            const [sx, sy] = this.projector.toScreen(pt[0], pt[1]);
            if (sx < minX) minX = sx;
            if (sx > maxX) maxX = sx;
            if (sy < minY) minY = sy;
            if (sy > maxY) maxY = sy;
          }
        }
      }
      if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;
      if (typeof window !== 'undefined' && window.innerWidth <= 900) {
        this._fitMobileBox(minX, minY, maxX, maxY);
        return;
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const aspect = this._getViewportAspect() || 0.7;
      const spanW = Math.max(maxX - minX, (maxY - minY) / aspect) * 1.44;
      const w = Math.max(220, Math.min(1120, spanW));
      const h = w * aspect;
      const maxCamY = Math.max(700 - h + 140, maxY - h * 0.8 + 20);
      let camX = Math.max(-180, Math.min(1000 - w + 180, cx - w * 0.5));
      const camY = Math.max(-140, Math.min(maxCamY, cy - h * 0.47));
      // Keep southern endpoints (e.g. Malacca) clear of the bottom-left #map-key legend box.
      if ((minX - camX) / w < 0.36 && (maxY - camY) / h > 0.65) {
        const minClearX = minX - w * 0.39;
        camX = Math.max(-180, Math.min(camX, minClearX));
      }
      this._animateCameraTo({
        x: camX,
        y: camY,
        w,
        h,
      });
    }

    _renderCorridors() {
      const y = this.year;
      const mask =
        this.locale +
        ':' +
        this.corridors
          .map((c) => (!c.span || (y >= c.span[0] && y <= c.span[1]) ? '1' : '0'))
          .join('');
      if (mask === this.activeCorridorMask) return;
      this.activeCorridorMask = mask;

      this.grpCorridors.innerHTML = '';
      const group = this._svgNode('g', {}, this.grpCorridors);
      for (const corr of this.corridors) {
        if (corr.span && (y < corr.span[0] || y > corr.span[1])) continue;
        const corrGroup = this._corridorGroupOf(corr);
        const corrTitle = this.corridorTitle(corr);
        const corrSummary = this.corridorSummary(corr);

        let pathStr = '';
        for (const seg of corr.segments) {
          for (let i = 0; i < seg.length; i++) {
            const [px, py] = this.projector.toScreen(seg[i][0], seg[i][1]);
            pathStr += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
          }
        }
        const itemG = this._svgNode(
          'g',
          {
            class: 'corridor-item',
            'data-corr-key': corr.key,
            'data-corr-group': corrGroup,
            'data-corr-kind': corr.kind,
          },
          group
        );
        this._svgNode(
          'path',
          {
            d: pathStr,
            class: `corridor-casing ${corr.kind}`,
            'data-corr-key': corr.key,
            'data-corr-group': corrGroup,
            'data-corr-kind': corr.kind,
          },
          itemG
        );
        const p = this._svgNode(
          'path',
          {
            d: pathStr,
            class: `corridor-line ${corr.kind}`,
            'data-corr-key': corr.key,
            'data-corr-group': corrGroup,
            'data-corr-kind': corr.kind,
          },
          itemG
        );
        p.dataset.corrTitle = corrTitle;
        p.dataset.corrSummary = corrSummary;

        const hit = this._svgNode(
          'path',
          {
            d: pathStr,
            class: `corridor-hit ${corr.kind}`,
            'data-corr-key': corr.key,
            'data-corr-group': corrGroup,
            'data-corr-kind': corr.kind,
          },
          itemG
        );
        hit.dataset.corrTitle = corrTitle;
        hit.dataset.corrSummary = corrSummary;

        if (corr.labelAt) {
          const [lx, ly] = this.projector.toScreen(corr.labelAt[0], corr.labelAt[1]);
          const lbl = this._svgNode(
            'text',
            {
              class: `corridor-caption ${corr.kind}`,
              'data-corr-key': corr.key,
              'data-corr-group': corrGroup,
              'data-corr-kind': corr.kind,
              'data-base-x': lx.toFixed(1),
              'data-base-y': ly.toFixed(1),
              'data-x': lx.toFixed(1),
              'data-y': ly.toFixed(1),
            },
            itemG
          );
          lbl.textContent = this._mapText(corrTitle);
        }
      }
      if (this.activeCorridorFocus) {
        const stillValid = this._activeCorridorsInYear().some(
          (c) => this._corridorGroupOf(c) === this.activeCorridorFocus.group
        );
        if (!stillValid) {
          this.clearCorridorFocus({ renderLegend: false });
        } else {
          this._syncCorridorFocusDom();
        }
      } else if (this._hoverCorridorFocus) {
        this._syncCorridorFocusDom();
      }
      this._rescaleSvgTypography();
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
    }

    _findCoLocatedSettlement(dynasty, lng, lat, maxKm = 28) {
      if (!dynasty || !Array.isArray(dynasty.settlements)) return null;
      const z = 1000 / this.camera.w;
      const tier2MinZoom =
        typeof window !== 'undefined' && window.innerWidth <= 900 ? 3.2 : 2.22;
      const showTier2 = z >= tier2MinZoom;
      let best = null;
      let bestKm = maxKm;
      for (const s of dynasty.settlements) {
        if (
          (s.appear !== undefined && this.year < s.appear) ||
          (s.vanish !== undefined && this.year >= s.vanish)
        ) {
          continue;
        }
        if (s.tier === 2 && !s.isCapital && !showTier2) continue;
        const km = this.projector.greatCircleKm([lng, lat], s.coord);
        if (km <= bestKm) {
          bestKm = km;
          best = s;
        }
      }
      return best;
    }

    _renderMilestones(dynasty) {
      this.grpMilestones.innerHTML = '';
      const group = this._svgNode('g', {}, this.grpMilestones);
      (dynasty.milestones || []).forEach((m, idx) => {
        const anchors = this._getMilestoneAnchors(dynasty, m);
        if (!anchors.length) return;
        const primarySiteIdx = this._defaultAnchorIndex(m, anchors, true);
        anchors.forEach((anc, siteIdx) => {
          if (!anc.coord) return;
          const [x, y] = this.projector.toScreen(anc.coord[0], anc.coord[1]);
          const isPrimary = siteIdx === primarySiteIdx;
          const pin = this._svgNode(
            'g',
            {
              class: isPrimary ? 'milestone-pin' : 'milestone-pin is-secondary-pin',
              'data-x': x.toFixed(1),
              'data-y': y.toFixed(1),
              'data-lng': anc.coord[0].toFixed(3),
              'data-lat': anc.coord[1].toFixed(3),
              'data-year': m.year,
              'data-idx': idx,
              'data-site-idx': siteIdx,
            },
            group
          );
          this._svgNode('circle', { class: 'ev-hit', r: 10 }, pin);
          this._svgNode('circle', { class: 'ev-halo-bg', r: 7.4 }, pin);
          this._svgNode('circle', { class: 'ev-halo', r: 7.4 }, pin);
          this._svgNode('circle', { class: 'ev-ring', r: 7.8 }, pin);
          this._svgNode('circle', { class: 'ev-ring ev-ring-2', r: 7.8 }, pin);
          this._svgNode('polygon', { class: 'ev-core', points: '0,-3.9 3.9,0 0,3.9 -3.9,0' }, pin);
        });
      });
      this._updateMilestoneStates(dynasty);
      this._rescaleSvgTypography();
      if (!this._deferTypographyDepth) {
        if (
          this.activeMilestone &&
          this.activeMilestone.dynastyKey === dynasty.key &&
          !this.activeMilestone.isAuto
        ) {
          this._positionMilestoneBalloon();
        } else {
          this._syncAutoMilestoneBalloon(dynasty);
        }
      }
    }

    _activeMilestoneIndex(dynasty) {
      if (
        this.activeMilestone &&
        !this.activeMilestone.isAuto &&
        this.activeMilestone.dynastyKey === dynasty.key &&
        this.activeMilestone.year === this.year
      ) {
        return this.activeMilestone.idx;
      }
      let exactIdx = -1;
      let activeIdx = -1;
      (dynasty.milestones || []).forEach((m, idx) => {
        if (m.year === this.year) exactIdx = idx;
        if (this._clampYearToDynasty(dynasty, m.year) <= this.year) activeIdx = idx;
      });
      return exactIdx >= 0 ? exactIdx : activeIdx;
    }

    _splitOutsideParens(str, sepRegex) {
      if (!str) return [];
      const parts = [];
      let depth = 0;
      let cur = '';
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === '（' || ch === '(') {
          depth++;
          cur += ch;
          continue;
        }
        if (ch === '）' || ch === ')') {
          depth = Math.max(0, depth - 1);
          cur += ch;
          continue;
        }
        if (depth === 0) {
          const rest = str.slice(i);
          const match = rest.match(sepRegex);
          if (match && match.index === 0) {
            if (cur.trim()) parts.push(cur.trim());
            cur = '';
            i += match[0].length - 1;
            continue;
          }
        }
        cur += ch;
      }
      if (cur.trim()) parts.push(cur.trim());
      return parts;
    }

    _milestoneCoords(m) {
      if (!m) return [];
      if (Array.isArray(m.siteCoords) && m.siteCoords.length) return m.siteCoords;
      return m.coord ? [m.coord] : [];
    }

    _getMilestoneAnchors(dynasty, m) {
      if (!m) return [];
      const cleanShort = (s) =>
        String(s || '')
          .replace(/\s*（[^）]*）|\s*\([^)]*\)/g, '')
          .trim() || String(s || '').trim();
      const zhParts = m.site ? this._splitOutsideParens(m.site, /\s*·\s*/) : [];
      if (
        Array.isArray(m.siteCoords) &&
        m.siteCoords.length >= 2 &&
        m.siteCoords.length === zhParts.length
      ) {
        const isModDyn = Boolean(dynasty && (dynasty.key === 'roc' || dynasty.key === 'prc'));
        let locParts;
        if (this.locale === 'en') {
          const enRaw = this._enMilestoneSite(dynasty, m);
          const enSplit = this._splitOutsideParens(enRaw, /\s*(?:·|&|\/|,)\s*/);
          locParts =
            enSplit.length === zhParts.length
              ? enSplit
              : zhParts.map((p) => (isModDyn ? this.trModernCity(p) : this.trTerm(p)));
        } else {
          locParts = zhParts.map((p) => (isModDyn ? this.trModernCity(p) : this.trTerm(p)));
        }
        const merged = [];
        for (let i = 0; i < m.siteCoords.length; i++) {
          const coord = m.siteCoords[i];
          const fullLabel = locParts[i] || '';
          const shortLabel = cleanShort(fullLabel);
          const nearIdx =
            this.projector && typeof this.projector.greatCircleKm === 'function'
              ? merged.findIndex((a) => this.projector.greatCircleKm(a.coord, coord) <= 32)
              : -1;
          if (nearIdx >= 0) {
            if (shortLabel && !merged[nearIdx].shortLabel.includes(shortLabel)) {
              merged[nearIdx].shortLabel += ` · ${shortLabel}`;
              merged[nearIdx].fullLabel += ` · ${fullLabel}`;
            }
          } else {
            merged.push({ shortLabel, fullLabel, coord });
          }
        }
        return merged;
      }
      if (!m.coord) return [];
      const rawSiteStr = m.site ? this.milestoneSite(dynasty, m) : '';
      const shortLabel = cleanShort(rawSiteStr).replace(/\s*·\s*/g, ' · ');
      return [{ shortLabel, fullLabel: rawSiteStr, coord: m.coord }];
    }

    _defaultAnchorIndex(m, anchors, ignoreActiveTrace = false) {
      if (!anchors || anchors.length <= 1) return 0;
      const canDist = Boolean(this.projector && typeof this.projector.greatCircleKm === 'function');
      if (!ignoreActiveTrace && Array.isArray(this.activeTrace) && canDist) {
        const tIdx = anchors.findIndex(
          (a) => a.coord && this.projector.greatCircleKm(this.activeTrace, a.coord) <= 30
        );
        if (tIdx >= 0) return tIdx;
      }
      if (m && m.coord && canDist) {
        let bestIdx = 0;
        let bestKm = Infinity;
        anchors.forEach((a, i) => {
          if (!a.coord) return;
          const km = this.projector.greatCircleKm(m.coord, a.coord);
          if (km < bestKm) {
            bestKm = km;
            bestIdx = i;
          }
        });
        if (bestKm <= 60) return bestIdx;
      }
      return 0;
    }

    _milestoneSpanBounds(anchors, defCam) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let maxKm = 0;
      const canDist = Boolean(this.projector && typeof this.projector.greatCircleKm === 'function');
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const [sx, sy] = this.projector.toScreen(a.coord[0], a.coord[1]);
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
        if (canDist) {
          for (let j = i + 1; j < anchors.length; j++) {
            const km = this.projector.greatCircleKm(a.coord, anchors[j].coord);
            if (km > maxKm) maxKm = km;
          }
        }
      }
      const ar = defCam.h / defCam.w;
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const padX = isMobile ? 74 : 112;
      const padY = isMobile ? 76 : 96;
      const reqW = Math.max(maxX - minX + padX * 2, (maxY - minY + padY * 2) / ar);
      const isContinental = maxKm > 1350 || reqW > defCam.w * 1.04;
      return { minX, maxX, minY, maxY, ar, isMobile, reqW, maxKm, isContinental };
    }

    _frameMilestoneAnchors(dynasty, m, opts = {}) {
      const isMapChange = Boolean(opts && opts.isMapChange);
      const anchors = this._getMilestoneAnchors(dynasty, m).filter((a) => a.coord);
      if (!anchors.length || !this.projector || typeof this._animateCameraTo !== 'function') {
        if (isMapChange && this.camera.w < this._getDefaultCamera().w * 0.85) {
          this.resetCamera();
        }
        return false;
      }
      const defCam = this._getDefaultCamera();
      const frameSingleCoord = (coord) => {
        if (!coord) return false;
        if (isMapChange) {
          const [sx, sy] = this.projector.toScreen(coord[0], coord[1]);
          const outX = sx < defCam.x + defCam.w * 0.14 || sx > defCam.x + defCam.w * 0.86;
          const outY = sy < defCam.y + defCam.h * 0.16 || sy > defCam.y + defCam.h * 0.84;
          if (outX || outY) {
            this._animateCameraTo({
              x: Math.max(-180, Math.min(1000 - defCam.w + 140, sx - defCam.w * 0.5)),
              y: Math.max(-150, Math.min(700 - defCam.h + 120, sy - defCam.h * 0.42)),
              w: defCam.w,
              h: defCam.h,
            });
            return true;
          }
          if (this.camera.w < defCam.w * 0.85) {
            this.resetCamera();
            return true;
          }
          return false;
        }
        this._panToward(coord[0], coord[1]);
        return true;
      };
      if (anchors.length === 1) return frameSingleCoord(anchors[0].coord);
      const { minX, maxX, minY, maxY, ar, isMobile, reqW, isContinental } =
        this._milestoneSpanBounds(anchors, defCam);
      if (isContinental) {
        const primaryCoord =
          (this.activeMilestone &&
            this.activeMilestone.milestone === m &&
            this.activeMilestone.anchorCoord) ||
          (anchors[this._defaultAnchorIndex(m, anchors)] || anchors[0]).coord;
        return frameSingleCoord(primaryCoord);
      }
      const minW = isMapChange ? defCam.w : Math.min(defCam.w, isMobile ? 310 : 410);
      const w = Math.max(minW, Math.min(defCam.w * 1.04, reqW));
      const h = w * ar;
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      if (
        isMapChange &&
        w <= defCam.w * 1.02 &&
        minX >= defCam.x + defCam.w * 0.12 &&
        maxX <= defCam.x + defCam.w * 0.88 &&
        minY >= defCam.y + defCam.h * 0.14 &&
        maxY <= defCam.y + defCam.h * 0.86
      ) {
        if (this.camera.w < defCam.w * 0.85) {
          this.resetCamera();
          return true;
        }
        return false;
      }
      this._animateCameraTo({
        x: Math.max(-180, Math.min(1000 - w + 140, cx - w * 0.5)),
        y: Math.max(-150, Math.min(700 - h + 120, cy - h * 0.45)),
        w,
        h,
      });
      return true;
    }

    _ensureMilestoneInView(dynasty, m) {
      if (!m || !this.projector || typeof this._animateCameraTo !== 'function') return false;
      const anchors = this._getMilestoneAnchors(dynasty, m).filter((a) => a.coord);
      if (anchors.length <= 1) {
        return this._ensureCoordInView(anchors[0] ? anchors[0].coord : m.coord);
      }
      const defCam = this._getDefaultCamera();
      const { isContinental } = this._milestoneSpanBounds(anchors, defCam);
      if (isContinental) {
        const primaryCoord =
          (this.activeMilestone &&
            this.activeMilestone.milestone === m &&
            this.activeMilestone.anchorCoord) ||
          (anchors[this._defaultAnchorIndex(m, anchors)] || anchors[0]).coord;
        return this._ensureCoordInView(primaryCoord);
      }
      const cam = this._cameraTarget || this.camera;
      const anyOut = anchors.some((a) => {
        const [sx, sy] = this.projector.toScreen(a.coord[0], a.coord[1]);
        return (
          sx < cam.x + cam.w * 0.12 ||
          sx > cam.x + cam.w * 0.88 ||
          sy < cam.y + cam.h * 0.14 ||
          sy > cam.y + cam.h * 0.86
        );
      });
      if (!anyOut) return false;
      return this._frameMilestoneAnchors(dynasty, m, { isMapChange: true });
    }

    _updateMilestoneStates(dynasty) {
      const activeIdx = this._activeMilestoneIndex(dynasty);
      const currentPins = [];
      const canDist = Boolean(this.projector && typeof this.projector.greatCircleKm === 'function');
      const settlementsHidden = Boolean(
        this.grpSettlements &&
          this.grpSettlements.classList &&
          this.grpSettlements.classList.contains('is-hidden')
      );
      const visibleCities =
        canDist && !settlementsHidden && dynasty && Array.isArray(dynasty.settlements)
          ? dynasty.settlements.filter(
              (s) =>
                Array.isArray(s.coord) &&
                (s.appear === undefined || this.year >= s.appear) &&
                (s.vanish === undefined || this.year < s.vanish) &&
                (s.tier !== 2 ||
                  (typeof this._isSettlementCapital === 'function'
                    ? this._isSettlementCapital(s, this.year)
                    : Boolean(s.isCapital)))
            )
          : [];
      const seenPastCoords = [];
      this.grpMilestones.querySelectorAll('.milestone-pin').forEach((pin) => {
        const idx = Number(pin.dataset.idx);
        const m = (dynasty.milestones || [])[idx];
        const effY = m ? this._clampYearToDynasty(dynasty, m.year) : Number(pin.dataset.year);
        const nextFuture = effY > this.year && idx !== activeIdx;
        const isCurrent = idx === activeIdx;
        const isPast = effY <= this.year && !isCurrent;
        let isPastOccluded = false;
        if (isPast && canDist && !pin.classList.contains('is-secondary-pin')) {
          const pinCoord =
            pin.dataset.lng !== undefined && pin.dataset.lat !== undefined
              ? [Number(pin.dataset.lng), Number(pin.dataset.lat)]
              : m && m.coord;
          if (pinCoord) {
            const onCity = visibleCities.some(
              (s) => this.projector.greatCircleKm(pinCoord, s.coord) <= 8
            );
            const dupPast =
              !onCity &&
              seenPastCoords.some((c) => this.projector.greatCircleKm(pinCoord, c) <= 6);
            isPastOccluded = onCity || dupPast;
            if (!isPastOccluded) seenPastCoords.push(pinCoord);
          }
        }
        pin.classList.toggle('is-future', nextFuture);
        pin.classList.toggle('is-past', isPast);
        pin.classList.toggle('is-past-occluded', isPastOccluded);
        pin.classList.toggle('is-current', isCurrent);
        if (isCurrent) currentPins.push(pin);
      });
      for (const pin of currentPins) {
        if (pin && pin.parentNode) pin.parentNode.appendChild(pin);
      }
    }

    _syncAutoMilestoneBalloon(dynasty) {
      if (!dynasty || !this.milestoneBalloon) return;
      const milestonesHidden =
        this.grpMilestones && this.grpMilestones.classList.contains('is-hidden');
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const genCard = this._id('genealogy-card');
      const mobileOverlayBusy =
        isMobile &&
        (this.mobileChronicleOpen || (genCard && !genCard.classList.contains('is-hidden')));
      if (
        milestonesHidden ||
        this.challenge ||
        this.activePerson ||
        this.activeCorridorFocus ||
        mobileOverlayBusy
      ) {
        if (this.activeMilestone && this.activeMilestone.isAuto) {
          this.closeMilestoneBalloon();
        }
        return;
      }
      const renderedLocale = this._effectiveRenderedLocale();
      if (
        this.activeMilestone &&
        !this.activeMilestone.isAuto &&
        this.activeMilestone.dynastyKey === dynasty.key &&
        this.activeMilestone.year === this.year &&
        !this.milestoneBalloon.classList.contains('is-hidden')
      ) {
        if (
          this.activeMilestone.locale !== renderedLocale ||
          this.activeMilestone.eraLabel !== this._eventEraLabel(dynasty, this.activeMilestone.milestone)
        ) {
          this.openMilestoneBalloon(dynasty, this.activeMilestone.milestone, {
            isAuto: false,
            siteIdx: this.activeMilestone.siteIdx,
          });
        } else {
          this._positionMilestoneBalloon();
        }
        return;
      }
      const activeIdx = this._activeMilestoneIndex(dynasty);
      const m = activeIdx >= 0 ? (dynasty.milestones || [])[activeIdx] : null;
      const calloutId = activeIdx >= 0 ? `${dynasty.key}:${activeIdx}` : null;
      // Only suppress re-opening while the user remains on the dismissed milestone;
      // once navigation moves to another milestone, clear stale dismissals so returning re-opens it.
      if (this.dismissedCalloutIds && this.dismissedCalloutIds.size) {
        for (const id of [...this.dismissedCalloutIds]) {
          if (id !== calloutId) this.dismissedCalloutIds.delete(id);
        }
      }
      if (
        !m ||
        !m.coord ||
        (calloutId && this.dismissedCalloutIds && this.dismissedCalloutIds.has(calloutId))
      ) {
        this.closeMilestoneBalloon();
        return;
      }
      // Keep an auto callout that already shows this milestone instead of rebuilding it on
      // every year step, so a tap that lands mid-playback still reaches its buttons.
      const am = this.activeMilestone;
      if (
        am &&
        am.isAuto &&
        am.milestone === m &&
        am.locale === renderedLocale &&
        am.eraLabel === this._eventEraLabel(dynasty, m) &&
        !this.milestoneBalloon.classList.contains('is-hidden')
      ) {
        this.grpMilestones.querySelectorAll('.milestone-pin').forEach((n) => {
          const sameM = Number(n.dataset.idx) === am.idx;
          n.classList.toggle('is-active', sameM);
          n.classList.toggle('is-anchor-pin', sameM && Number(n.dataset.siteIdx) === am.siteIdx);
        });
        this._positionMilestoneBalloon();
        return;
      }
      this.openMilestoneBalloon(dynasty, m, { isAuto: true });
      if (this.playing && !this.dragState && !this.pinchState) {
        if (this._ensureMilestoneInView(dynasty, m)) {
          this.playHoldTicks = Math.max(this.playHoldTicks, 3);
        }
      }
    }

    _resolvePinMilestone(dynasty, milestoneEl) {
      if (!milestoneEl || !dynasty) return null;
      const list = dynasty.milestones || [];
      const m0 =
        (milestoneEl.dataset.idx !== undefined && list[Number(milestoneEl.dataset.idx)]) ||
        list.find((item) => item.year === Number(milestoneEl.dataset.year)) ||
        null;
      if (!m0 || !m0.coord) return m0;
      if (
        milestoneEl.classList &&
        (milestoneEl.classList.contains('is-current') || milestoneEl.classList.contains('is-active'))
      ) {
        return m0;
      }
      const pinCoord =
        milestoneEl.dataset.lng !== undefined && milestoneEl.dataset.lat !== undefined
          ? [Number(milestoneEl.dataset.lng), Number(milestoneEl.dataset.lat)]
          : m0.coord;
      const colocated = list.filter(
        (item) => item.coord && this.projector.greatCircleKm(pinCoord, item.coord) <= 18
      );
      if (colocated.length <= 1) return m0;
      if (
        this.activeMilestone &&
        this.activeMilestone.dynastyKey === dynasty.key &&
        !this.milestoneBalloon.classList.contains('is-hidden') &&
        colocated.includes(this.activeMilestone.milestone)
      ) {
        return this.activeMilestone.milestone;
      }
      const pastOrNow = colocated.filter(
        (item) => this._clampYearToDynasty(dynasty, item.year) <= this.year
      );
      return pastOrNow.length > 0 ? pastOrNow[pastOrNow.length - 1] : colocated[0];
    }

    _findRelicStopForMilestone(dynasty, m) {
      if (!dynasty || !m) return null;
      if (!Array.isArray(dynasty.milestones) || !dynasty.milestones.includes(m)) return null;
      const map = {
        'zhanguo:-228': 0,
        'qin:-221': 1,
        'qin:-206': 2,
        'xihan:8': 3,
        'donghan:25': 4,
        'donghan:189': 5,
        'donghan:196': 6,
        'sanguo:220': 7,
        'xijin:311': 8,
        'dongjin:352': 9,
        'sui:589': 10,
        'tang:618': 10,
        'tang:630': 11,
        'wudai:936': 12,
      };
      const idx = map[`${dynasty.key}:${m.year}`];
      return idx !== undefined ? idx : null;
    }

    // Invariant: each Event Storyline (`isStory: true` in PERSON_PROFILES) maps to
    // EXACTLY ONE canonical milestone (`<dynastyKey>:<year>`) for its `[始末]` badge.
    // Never attach `[始末]` to multiple milestones for the same story (enforced in suite_search_runtime.js).
    _findStoryForMilestone(dynasty, m) {
      if (!dynasty || !m) return null;
      if (!Array.isArray(dynasty.milestones) || !dynasty.milestones.includes(m)) return null;
      const map = {
        'zhanguo:-230': { key: 'qintongyi', stopIdx: -1, titleZh: '秦灭六国' },
        'qin:-206': { key: 'chuhan', stopIdx: -1, titleZh: '楚汉之争' },
        'donghan:208': { key: 'chibi', stopIdx: -1, titleZh: '赤壁之战' },
        'tang:755': { key: 'anshi', stopIdx: -1, titleZh: '安史之乱' },
        'beisong:1127': { key: 'jingkang', stopIdx: -1, titleZh: '靖康之变' },
        'ming:1399': { key: 'jingnan', stopIdx: -1, titleZh: '靖难之役' },
        'qing:1851': { key: 'taiping', stopIdx: -1, titleZh: '太平天国' },
        'roc:1935': { key: 'changzheng', stopIdx: -1, titleZh: '红军长征' },
      };
      return map[`${dynasty.key}:${m.year}`] || null;
    }

    _getMilestonePersonTokens(isEn) {
      const cacheKey = isEn ? '_milestonePersonTokensEn' : '_milestonePersonTokensZh';
      if (this[cacheKey]) return this[cacheKey];
      const profiles = (HistoricalAtlasController.PERSON_PROFILES || []).filter(
        (p) => p && !p.isStory && !p.isRelic
      );
      const deniedZh = new Set(['新莽', '安史', '天可汗', '陈胜吴广']);
      const roleWordRe =
        /\b(Emperor|Empress|King|Prince|Duke|Lord|Marquis|General|Marshal|Minister|Chancellor|Poet|Master|Founder|First|Last|Great|Northern|Southern|Western|Eastern|Dynasty|Empire|Heavenly|Khan|Grand|Imperial|Regent|Philosopher|Strategist|Historian|Statesman|Reformer|Rebel|Usurper|Monk|Traveler|Navigator|Hero|Sage|Saint|Consort)\b/;
      const tokens = [];
      for (const p of profiles) {
        const sp = Array.isArray(p.span) && p.span.length >= 2 ? p.span : [-9999, 9999];
        const minY = sp[0] - 10;
        const maxY = sp[1] + 20;
        const seen = new Set();
        const add = (token) => {
          if (!token || seen.has(token)) return;
          seen.add(token);
          tokens.push({ token, key: p.key, zh: p.zh, en: p.en, minY, maxY });
        };
        if (!isEn) {
          add(p.zh);
          for (const a of p.aliases || []) {
            if (/^[\u4e00-\u9fff]{2,}$/.test(a) && !deniedZh.has(a)) add(a);
          }
        } else {
          if (p.en) {
            add(p.en);
            const empOf = p.en.match(/^(Emperor\s+[A-Z][a-z]+)\s+of\s+/);
            if (empOf) add(empOf[1]);
            const empSuf = p.en.match(/^([A-Z][a-z]+)\s+Emperor$/);
            if (empSuf && empSuf[1].length >= 5) {
              add(`Emperor ${empSuf[1]}`);
              add(empSuf[1]);
            }
          }
          for (const a of p.aliases || []) {
            if (/^[A-Z][A-Za-z'\- ]{3,}$/.test(a)) add(a);
          }
          if (p.courtesyEn) {
            for (const seg of p.courtesyEn.split(/[,·/()]+/)) {
              const clean = seg.trim();
              if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}$/.test(clean) && !roleWordRe.test(clean)) {
                add(clean);
              }
            }
          }
        }
      }
      tokens.sort((a, b) => b.token.length - a.token.length);
      this[cacheKey] = tokens;
      return tokens;
    }

    _matchMilestonePersons(rawText, year, isEn) {
      if (!rawText || !Number.isFinite(year)) return [];
      const tokens = this._getMilestonePersonTokens(isEn);
      const used = new Uint8Array(rawText.length);
      const hits = [];
      for (const t of tokens) {
        if (year < t.minY || year > t.maxY) continue;
        let from = 0;
        while (from < rawText.length) {
          const idx = rawText.indexOf(t.token, from);
          if (idx === -1) break;
          const end = idx + t.token.length;
          from = idx + 1;
          if (isEn) {
            const prev = idx > 0 ? rawText[idx - 1] : '';
            const next = end < rawText.length ? rawText[end] : '';
            if (/[A-Za-z]/.test(prev) || /[A-Za-z]/.test(next)) continue;
          }
          let overlap = false;
          for (let i = idx; i < end; i++) {
            if (used[i]) {
              overlap = true;
              break;
            }
          }
          if (overlap) continue;
          for (let i = idx; i < end; i++) used[i] = 1;
          hits.push({ start: idx, end, key: t.key, zh: t.zh, en: t.en });
        }
      }
      if (!hits.length) return [];
      hits.sort((a, b) => a.start - b.start);
      // Merge adjacent tokens for the same figure (e.g. 汉高祖 + 刘邦 -> 汉高祖刘邦)
      const merged = [];
      for (const h of hits) {
        const prev = merged[merged.length - 1];
        if (prev && prev.key === h.key) {
          const gap = rawText.slice(prev.end, h.start);
          if (gap === '' || (isEn && gap === ' ')) {
            prev.end = h.end;
            continue;
          }
        }
        merged.push({ ...h });
      }
      const seenKeys = new Set();
      return merged.filter((h) => {
        if (seenKeys.has(h.key)) return false;
        seenKeys.add(h.key);
        return true;
      });
    }

    _formatMilestoneBalloonHeadline(dynasty, m, headlineText) {
      const isEn = this.locale === 'en';
      const sourceText = isEn ? headlineText : (m && m.headline) || headlineText || '';
      const hits = this._matchMilestonePersons(sourceText, m && m.year, isEn);
      if (!hits.length) return escHtml(headlineText);
      const renderSeg = (seg) => escHtml(isEn ? seg : this._zh(seg));
      let html = '';
      let cursor = 0;
      for (const h of hits) {
        if (h.start > cursor) html += renderSeg(sourceText.slice(cursor, h.start));
        const label = renderSeg(sourceText.slice(h.start, h.end));
        const tip = isEn
          ? `View ${h.en || h.zh}'s life trajectory`
          : this._zh(`查看「${h.zh}」生平行迹`);
        html += `<button type="button" class="ep-person" data-person-key="${escHtml(h.key)}" title="${escHtml(tip)}">${label}</button>`;
        cursor = h.end;
      }
      if (cursor < sourceText.length) html += renderSeg(sourceText.slice(cursor));
      return html;
    }

    _measureMilestoneBalloonSize(estW = 0, estH = 0) {
      if (this.milestoneBalloon && this.milestoneBalloon.style) {
        const prevLeft = this.milestoneBalloon.style.left;
        const prevTop = this.milestoneBalloon.style.top;
        this.milestoneBalloon.style.left = '0px';
        this.milestoneBalloon.style.top = '0px';
        const realW = this.milestoneBalloon.offsetWidth;
        const realH = this.milestoneBalloon.offsetHeight;
        this.milestoneBalloon.style.left = prevLeft;
        this.milestoneBalloon.style.top = prevTop;
        if (realW > 0 && realH > 0) {
          this._milestoneBalloonSize = { w: realW, h: realH };
          return;
        }
      }
      this._milestoneBalloonSize = {
        w: estW || (this._milestoneBalloonSize && this._milestoneBalloonSize.w) || 260,
        h: estH || (this._milestoneBalloonSize && this._milestoneBalloonSize.h) || 62,
      };
    }

    _selectMilestoneAnchor(siteIdx, anchorsOpt = null) {
      const am = this.activeMilestone;
      if (!am || !this.milestoneBalloon) return;
      const amDyn = this.dynasties.find((d) => d.key === am.dynastyKey);
      const anchors = anchorsOpt || am.anchors || this._getMilestoneAnchors(amDyn, am.milestone);
      const anc = anchors[siteIdx];
      if (!anc || !anc.coord) return;
      am.siteIdx = siteIdx;
      am.anchorCoord = anc.coord;
      am.anchors = anchors;
      this.grpMilestones.querySelectorAll('.milestone-pin').forEach((n) => {
        const sameM = Number(n.dataset.idx) === am.idx;
        n.classList.toggle('is-anchor-pin', sameM && Number(n.dataset.siteIdx) === siteIdx);
      });
    }

    openMilestoneBalloon(dynasty, m, opts = {}) {
      const isAuto = Boolean(opts && opts.isAuto);
      const nextSuspended = (opts && opts.suspendedGenealogy) || null;
      if (!isAuto && this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      const genCardEl = this._id('genealogy-card');
      if (
        !isAuto &&
        typeof window !== 'undefined' &&
        window.innerWidth <= 900 &&
        genCardEl &&
        genCardEl.classList &&
        !genCardEl.classList.contains('is-hidden')
      ) {
        this.closeGenealogyCard();
      }
      if (!isAuto) {
        this._suspendedGenealogy = nextSuspended;
      }
      const mIdx = (dynasty.milestones || []).indexOf(m);
      if (!isAuto && this.dismissedCalloutIds && mIdx >= 0) {
        this.dismissedCalloutIds.delete(`${dynasty.key}:${mIdx}`);
      }
      const anchors = this._getMilestoneAnchors(dynasty, m);
      const siteIdx =
        opts && Number.isInteger(opts.siteIdx) && anchors[opts.siteIdx]
          ? opts.siteIdx
          : this._defaultAnchorIndex(m, anchors);
      const anchorCoord = (anchors[siteIdx] && anchors[siteIdx].coord) || m.coord;
      this.activeMilestone = {
        dynastyKey: dynasty.key,
        milestone: m,
        idx: mIdx,
        siteIdx,
        anchorCoord,
        anchors,
        year: this.year,
        isAuto,
        locale: this._effectiveRenderedLocale(),
      };
      this.grpMilestones.querySelectorAll('.milestone-pin').forEach((n) => {
        const sameM = Number(n.dataset.idx) === mIdx;
        n.classList.toggle('is-active', sameM);
        n.classList.toggle('is-anchor-pin', sameM && Number(n.dataset.siteIdx) === siteIdx);
      });
      if (!isAuto) {
        this._highlightCurrentMilestone(dynasty);
        this._updateMilestoneStates(dynasty);
      }
      if (!anchorCoord || (opts && opts.fromStep && this.grpMilestones && this.grpMilestones.classList.contains('is-hidden'))) {
        this.milestoneBalloon.classList.add('is-hidden');
        const vf = this._id('viewport-frame');
        if (vf) vf.classList.remove('has-open-milestone-balloon');
        return;
      }
      const yrText = this.formatYear(m.year);
      const eraLabel = this._eventEraLabel(dynasty, m);
      this.activeMilestone.eraLabel = eraLabel;
      const headlineText = this.milestoneHeadline(dynasty, m);
      const headlineHtml = this._formatMilestoneBalloonHeadline(dynasty, m, headlineText);
      const pillsData = this._buildMilestonePillsData(dynasty, m, anchors);
      const { placeHtml, relicStopIdx, relicHtml, storyHit, storyHtml, placeEstText, relicLabel, storyLabel } =
        pillsData;
      const closeTitle = this.locale === 'en' ? 'Dismiss event callout' : '关闭此事件浮签';
      this.milestoneBalloon.innerHTML =
        `<div class="ep-head"><span class="ep-year">${yrText} · ${eraLabel}</span>${placeHtml}${relicHtml}${storyHtml}<button type="button" class="ep-close" title="${closeTitle}" aria-label="${closeTitle}">×</button></div>` +
        `<div class="ep-text">${headlineHtml}</div>`;
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const isMultiAnchor = anchors.length >= 2;
      const maxW = isMobile ? Math.min(268, (window.innerWidth || 390) - 20) : 348;
      const headW =
        this._estimateLocalTextWidth(
          `${yrText} · ${eraLabel}${placeEstText ? ` ${placeEstText}` : ''}${relicStopIdx !== null ? ` 玺 ${relicLabel}` : ''}${storyHit ? ` 事 ${storyLabel}` : ''}`,
          11.5,
          0
        ) + (isMultiAnchor ? 40 + anchors.length * 22 : 52);
      const textW = this._estimateLocalTextWidth(headlineText, isMobile ? 11.5 : 12.2, 0);
      const estW = Math.round(
        Math.max(isMobile ? 190 : 220, Math.min(maxW, Math.max(headW, textW + 24)))
      );
      const headLines = Math.max(1, Math.ceil(headW / Math.max(120, estW - 28)));
      const textLines = Math.max(1, Math.ceil(textW / Math.max(120, estW - 22)));
      const estH = Math.round(16 + headLines * (isMobile ? 22 : 20) + textLines * 17.5);
      this._milestoneBalloonSize = { w: estW, h: estH };
      this._bindMilestonePills(this.milestoneBalloon, dynasty, m, anchors, relicStopIdx, storyHit);
      const closeBtn = this.milestoneBalloon.querySelector('.ep-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.dismissedCalloutIds && mIdx >= 0) {
            this.dismissedCalloutIds.add(`${dynasty.key}:${mIdx}`);
          }
          this.closeMilestoneBalloon({ userDismiss: true });
        });
      }
      this.milestoneBalloon.classList.remove('is-hidden', 'is-offscreen');
      if (this.locale === 'zh-tw') this._applyZhHantDom(this.milestoneBalloon);
      this._syncMobileChroniclePeek(dynasty, m, { anchors, pillsData, headlineText, headlineHtml });
      this._measureMilestoneBalloonSize(estW, estH);
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('has-open-milestone-balloon');
      this._positionMilestoneBalloon();
    }

    _buildMilestonePillsData(dynasty, m, anchors) {
      const traceTitle =
        this.locale === 'en' ? 'Click to trace place history' : '点击查看此地历代沿革（点地溯源）';
      const isMultiAnchor = anchors.length >= 2;
      const pillsInner = anchors
        .map((anc, k) => {
          if (!anc || !anc.shortLabel) return '';
          const tip = `${anc.fullLabel || anc.shortLabel} · ${traceTitle}`;
          return `<button type="button" class="ep-place" data-site-idx="${k}" title="${escHtml(tip)}">${SVG_ICONS.pin} ${anc.shortLabel} ›</button>`;
        })
        .join('');
      const placeHtml = pillsInner
        ? isMultiAnchor
          ? `<span class="ep-places">${pillsInner}</span>`
          : pillsInner
        : '';
      const placeEstText = anchors
        .map((a) => (a && a.shortLabel ? `${a.shortLabel} ›` : ''))
        .filter(Boolean)
        .join('  ');
      const relicStopIdx = this._findRelicStopForMilestone(dynasty, m);
      const relicTitle =
        this.locale === 'en'
          ? 'Trace the Heirloom Seal of the Realm across dynasties'
          : '点击溯源「传国玉玺」历代流转行迹（和氏璧 → 秦始皇 → 后唐玄武楼）';
      const relicLabel = this.locale === 'en' ? 'Seal ›' : '传国玺 ›';
      const relicHtml =
        relicStopIdx !== null
          ? `<button type="button" class="ep-relic-seal" title="${relicTitle}"><span class="seal-stamp">玺</span><span>${relicLabel}</span></button>`
          : '';
      const storyHit = this._findStoryForMilestone(dynasty, m);
      const storyTitle =
        this.locale === 'en'
          ? 'Open the full multi-act historical storyline on the map'
          : `点击展开「${(storyHit && storyHit.titleZh) || '大事件'}」全脉络时空推演`;
      const storyLabel = this.locale === 'en' ? 'Story ›' : '始末 ›';
      const storyHtml = storyHit
        ? `<button type="button" class="ep-relic-seal ep-story-seal" title="${storyTitle}"><span class="seal-stamp">事</span><span>${storyLabel}</span></button>`
        : '';
      return {
        pillsInner,
        placeHtml,
        relicStopIdx,
        relicHtml,
        storyHit,
        storyHtml,
        placeEstText,
        relicLabel,
        storyLabel,
      };
    }

    _bindMilestonePills(container, dynasty, m, anchors, relicStopIdx, storyHit) {
      if (!container) return;
      const placeBtns =
        typeof container.querySelectorAll === 'function'
          ? Array.from(container.querySelectorAll('.ep-place'))
          : [container.querySelector('.ep-place')].filter(Boolean);
      placeBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const k = Number(btn.dataset.siteIdx || 0);
          const anc = anchors[k] || anchors[0];
          const baseCoord = (anc && anc.coord) || m.coord;
          if (!baseCoord) return;
          const coCity = this._findCoLocatedSettlement(dynasty, baseCoord[0], baseCoord[1], 28);
          const targetCoord = coCity ? coCity.coord : baseCoord;
          if (this.activeMilestone && this.activeMilestone.milestone === m) {
            this.activeMilestone.isAuto = false;
            this._selectMilestoneAnchor(k, anchors);
          }
          this._openGenealogy(
            targetCoord[0],
            targetCoord[1],
            coCity ? null : anc && anc.shortLabel ? anc.shortLabel : null
          );
          this._panToward(targetCoord[0], targetCoord[1]);
        });
      });
      const relicBtn =
        typeof container.querySelector === 'function'
          ? container.querySelector('.ep-relic-seal:not(.ep-story-seal)')
          : null;
      if (relicBtn && relicStopIdx !== null) {
        relicBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openPerson('yuxi', relicStopIdx);
        });
      }
      const storyBtn =
        typeof container.querySelector === 'function'
          ? container.querySelector('.ep-story-seal')
          : null;
      if (storyBtn && storyHit) {
        storyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openPerson(storyHit.key, storyHit.stopIdx);
        });
      }
      this._bindMilestonePersonLinks(container, dynasty, m);
    }

    _bindMilestonePersonLinks(container, dynasty, m) {
      if (!container || !dynasty || !m) return;
      const personBtns =
        typeof container.querySelectorAll === 'function'
          ? Array.from(container.querySelectorAll('.ep-person'))
          : [];
      const mIdx = (dynasty.milestones || []).indexOf(m);
      personBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const key = btn.dataset && btn.dataset.personKey;
          if (!key) return;
          this._openPerson(key, {
            returnMilestone: {
              dynastyKey: dynasty.key,
              year: m.year,
              mIdx,
              ...(mIdx < 0 ? { milestone: m } : {}),
            },
          });
        });
      });
    }

    _syncMobileChroniclePeek(dynasty, m, prebuilt = null) {
      const pane = this._id('chronicle-pane');
      const pillsEl = this._id('mobile-peek-pills');
      const textEl = this._id('mobile-peek-text');
      if (!pane || !pillsEl || !textEl || !pane.classList) return;
      const milestonesHidden =
        this.grpMilestones &&
        this.grpMilestones.classList &&
        this.grpMilestones.classList.contains('is-hidden');
      const hidden =
        !dynasty || !m || milestonesHidden || this.activePolity || this.activePerson || this.challenge;
      if (hidden) {
        pane.classList.remove('has-mobile-peek');
        pillsEl.innerHTML = '';
        if (textEl.nodeType === 1) {
          textEl.innerHTML = '';
        } else {
          textEl.innerHTML = '';
          textEl.textContent = '';
        }
        this._updateMobileChronicleBtn(this.dynasties[this.dynastyIdx]);
        return;
      }
      const anchors = (prebuilt && prebuilt.anchors) || this._getMilestoneAnchors(dynasty, m);
      const pillsData = (prebuilt && prebuilt.pillsData) || this._buildMilestonePillsData(dynasty, m, anchors);
      const headlineText = (prebuilt && prebuilt.headlineText) || this.milestoneHeadline(dynasty, m);
      const headlineHtml =
        (prebuilt && prebuilt.headlineHtml) ||
        this._formatMilestoneBalloonHeadline(dynasty, m, headlineText);
      pillsEl.innerHTML = `${pillsData.pillsInner}${pillsData.relicHtml}${pillsData.storyHtml}`;
      this._bindMilestonePills(pillsEl, dynasty, m, anchors, pillsData.relicStopIdx, pillsData.storyHit);
      textEl.innerHTML = headlineHtml;
      if (textEl.nodeType !== 1) textEl.textContent = headlineText;
      this._bindMilestonePersonLinks(textEl, dynasty, m);
      if (typeof textEl.setAttribute === 'function') {
        const tip = this.locale === 'en' ? 'Expand chronicle list' : '展开本朝大事记';
        textEl.setAttribute('aria-label', `${headlineText} · ${tip}`);
      }
      if (this.locale === 'zh-tw') {
        this._applyZhHantDom(pillsEl);
        this._applyZhHantDom(textEl);
      }
      pane.classList.add('has-mobile-peek');
      this._updateMobileChronicleBtn(dynasty);
    }

    // Box of the event city's name, in the same coordinates as the balloon. The event
    // city is the nearest settlement within 10 CSS px of the pin (event and city
    // coordinates often differ by a few hundredths of a degree). The name's offset from
    // the pin is measured only while the camera is still (on open and after each move
    // settles), so pan and zoom frames reuse it without layout reads.
    _milestoneAnchorLabel(am, sx, sy, scale, rect, px, py) {
      if (!am || !this.svg) return null;
      const moving = Boolean(this.svg.classList && this.svg.classList.contains('is-camera-moving'));
      const key = `${sx.toFixed(1)},${sy.toFixed(1)}:${this.camera.w.toFixed(1)}`;
      if (!moving && am._labelKey !== key && typeof this.svg.querySelectorAll === 'function') {
        am._labelKey = key;
        am._labelOffset = null;
        let city = null;
        let best = 10 / scale;
        for (const node of this.svg.querySelectorAll('.settlement-node')) {
          const d = Math.hypot(Number(node.dataset.x) - sx, Number(node.dataset.y) - sy);
          if (d <= best) {
            best = d;
            city = node;
          }
        }
        const name = city && !city.classList.contains('is-crowded-hidden') ? city.querySelector('.name') : null;
        const b = name && name.getBoundingClientRect();
        const x0 = (rect.left || 0) + px, y0 = (rect.top || 0) + py;
        // A name far from its dot has not been laid out yet; measure again after layout.
        if (b && b.width && Math.hypot((b.left + b.right) / 2 - x0, (b.top + b.bottom) / 2 - y0) > 80) {
          am._labelKey = null;
        } else if (b && b.width) {
          // Text boxes include some leading; a balloon that only touches the glyphs is fine.
          const pad = -2;
          am._labelOffset = {
            left: b.left - x0 - pad,
            right: b.right - x0 + pad,
            top: b.top - y0 - pad,
            bottom: b.bottom - y0 + pad,
          };
        }
      }
      const o = am._labelOffset;
      return o ? { left: px + o.left, right: px + o.right, top: py + o.top, bottom: py + o.bottom } : null;
    }

    _positionMilestoneBalloon(viewportRect = null) {
      const am = this.activeMilestone;
      const anchorCoord = am && (am.anchorCoord || am.milestone.coord);
      if (!anchorCoord) return;
      const [sx, sy] = this.projector.toScreen(anchorCoord[0], anchorCoord[1]);
      const rect =
        viewportRect ||
        (this.dragState && this.dragState.rect) ||
        (this.pinchState && this.pinchState.rect) ||
        this._cameraViewportRect ||
        this.svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this._cameraViewportRect = rect;
      const scale = Math.min(rect.width / this.camera.w, rect.height / this.camera.h);
      const padX = (rect.width - this.camera.w * scale) * 0.5;
      const padY = (rect.height - this.camera.h * scale) * 0.5;
      const px = padX + (sx - this.camera.x) * scale;
      const py = padY + (sy - this.camera.y) * scale;
      if (px < -16 || px > rect.width + 16 || py < -16 || py > rect.height + 16) {
        this.milestoneBalloon.classList.add('is-offscreen');
        return;
      }
      this.milestoneBalloon.classList.remove('is-offscreen');
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const genCard = this._id('genealogy-card');
      const genOpen =
        genCard && !genCard.classList.contains('is-hidden') && !isMobile;
      const bW =
        (this._milestoneBalloonSize && this._milestoneBalloonSize.w) ||
        this.milestoneBalloon.offsetWidth ||
        (isMobile ? 228 : 260);
      const bH =
        (this._milestoneBalloonSize && this._milestoneBalloonSize.h) ||
        this.milestoneBalloon.offsetHeight ||
        (isMobile ? 54 : 62);
      const minLeft = isMobile ? 8 : 12;
      const rightLimit = Math.max(
        minLeft,
        genOpen ? rect.width - 356 - bW : rect.width - bW - (isMobile ? 8 : 12)
      );
      const minTop = isMobile ? 48 : 12;
      const maxTop = Math.max(minTop, rect.height - bH - (isMobile ? 56 : 16));
      const safeBelowMaxTop = isMobile ? Math.max(minTop, rect.height - bH - 116) : maxTop;
      const pinGap = isMobile ? 10 : 12;

      const sideTop = Math.max(minTop, Math.min(maxTop, py - bH * 0.42));
      const midLeft = Math.max(minLeft, Math.min(rightLimit, px - bW * 0.5));
      let candidates = [];
      if (px + pinGap <= rightLimit) {
        candidates.push({ left: px + pinGap, top: sideTop, caretDir: 'left' });
      }
      if (px - bW - pinGap >= minLeft) {
        candidates.push({ left: px - bW - pinGap, top: sideTop, caretDir: 'right' });
      }
      if (py - bH - pinGap >= minTop) {
        candidates.push({ left: midLeft, top: py - bH - pinGap, caretDir: 'bottom' });
      }
      if (py + pinGap + 4 <= safeBelowMaxTop) {
        candidates.push({ left: midLeft, top: py + pinGap + 4, caretDir: 'top' });
      }
      if (!candidates.length) {
        candidates.push({
          left: midLeft,
          top: Math.min(maxTop, py + pinGap + 4),
          caretDir: 'top',
        });
      }
      // Keep the event city's own name readable: drop placements that cover it.
      const label = this._milestoneAnchorLabel(am, sx, sy, scale, rect, px, py);
      if (label) {
        const clear = candidates.filter(
          (c) =>
            c.left >= label.right || c.left + bW <= label.left || c.top >= label.bottom || c.top + bH <= label.top
        );
        if (clear.length) candidates = clear;
      }

      let chosen = candidates[0];
      if (candidates.length > 1 && am && Array.isArray(am.anchors) && am.anchors.length >= 2) {
        const siblingPts = [];
        for (let i = 0; i < am.anchors.length; i++) {
          if (i === am.siteIdx || !am.anchors[i].coord) continue;
          const [asx, asy] = this.projector.toScreen(
            am.anchors[i].coord[0],
            am.anchors[i].coord[1]
          );
          const spx = padX + (asx - this.camera.x) * scale;
          const spy = padY + (asy - this.camera.y) * scale;
          if (spx >= 0 && spx <= rect.width && spy >= 0 && spy <= rect.height) {
            siblingPts.push([spx, spy]);
          }
        }
        if (siblingPts.length) {
          let bestHits = Infinity;
          for (const c of candidates) {
            let hits = 0;
            for (const [spx, spy] of siblingPts) {
              if (
                spx >= c.left - 8 &&
                spx <= c.left + bW + 8 &&
                spy >= c.top - 8 &&
                spy <= c.top + bH + 8
              ) {
                hits += 1;
              }
            }
            if (hits < bestHits) {
              bestHits = hits;
              chosen = c;
              if (hits === 0) break;
            }
          }
        }
      }
      const { left, top, caretDir } = chosen;
      const caretX = Math.max(14, Math.min(bW - 14, Math.round(px - left)));
      const caretY = Math.max(12, Math.min(bH - 12, Math.round(py - top)));
      this.milestoneBalloon.dataset.caret = caretDir;
      this.milestoneBalloon.style.setProperty('--caret-x', `${caretX}px`);
      this.milestoneBalloon.style.setProperty('--caret-y', `${caretY}px`);
      this.milestoneBalloon.style.left = `${Math.round(left)}px`;
      this.milestoneBalloon.style.top = `${Math.round(top)}px`;
    }

    closeMilestoneBalloon(opts = {}) {
      const suspended = this._suspendedGenealogy || null;
      this._suspendedGenealogy = null;
      this.activeMilestone = null;
      this.milestoneBalloon.classList.add('is-hidden');
      this.milestoneBalloon.classList.remove('is-offscreen');
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.remove('has-open-milestone-balloon');
      this.grpMilestones
        .querySelectorAll('.milestone-pin.is-active')
        .forEach((n) => n.classList.remove('is-active'));
      this._syncMobileChroniclePeek(null, null);
      if (
        opts &&
        opts.userDismiss &&
        suspended &&
        !this.activePerson &&
        !this.activeTrace &&
        !this.challenge &&
        typeof this._openGenealogy === 'function'
      ) {
        this._openGenealogy(suspended.lng, suspended.lat, suspended.label, {
          returnPerson: suspended.returnPerson,
          eventsOnly: suspended.eventsOnly,
          restoreScrollTop: suspended.scrollTop,
        });
      }
    }

    _setPolityFocus(targetTitle) {
      if (!this.grpPolities) return;
      if (!targetTitle && this.activePolity) {
        const pol = this._polityPolsInSnap(this.activePolity, this.lastRenderedSnap)[0];
        if (pol) targetTitle = pol.title;
      } else if (!targetTitle && this.eraFocus) {
        targetTitle = this._eraFocusTitle();
      }
      const focusTargets = [this.grpPolities, this.grpPolityLabels].filter(Boolean);
      if (!targetTitle) {
        for (const grp of focusTargets) {
          grp.classList.remove('has-polity-focus');
          grp.querySelectorAll('.is-focused').forEach((el) => el.classList.remove('is-focused'));
        }
        return;
      }
      for (const grp of focusTargets) {
        grp.classList.add('has-polity-focus');
        grp.querySelectorAll('.polity-shape, .polity-caption').forEach((el) => {
          const match =
            targetTitle === '__neighbors__'
              ? el.dataset.polityRole === 'neighbor'
              : el.dataset.polityTitle === targetTitle;
          el.classList.toggle('is-focused', match);
        });
      }
    }

    _zoomToPolity(polityTitle, snap = this.lastRenderedSnap) {
      if (!snap || !Array.isArray(snap.polities)) return;
      const matches = snap.polities.filter((p) => p.title === polityTitle && p.shape);
      if (!matches.length) return;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const visitRing = (ring) => {
        for (const pt of ring || []) {
          const [sx, sy] = this.projector.toScreen(pt[0], pt[1]);
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }
      };
      for (const pol of matches) {
        if (pol.shape.type === 'Polygon') {
          (pol.shape.coordinates || []).forEach(visitRing);
        } else if (pol.shape.type === 'MultiPolygon') {
          (pol.shape.coordinates || []).forEach((poly) => (poly || []).forEach(visitRing));
        }
      }
      if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;
      if (typeof window !== 'undefined' && window.innerWidth <= 900) {
        this._fitMobileBox(minX, minY, maxX, maxY);
        return;
      }

      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const spanW = Math.max(maxX - minX, (maxY - minY) / 0.7) * 1.38;
      const w = Math.max(170, Math.min(1000, spanW));
      const h = w * 0.7;
      this._animateCameraTo({
        x: Math.max(-180, Math.min(1000 - w + 180, cx - w * 0.5)),
        y: Math.max(-120, Math.min(700 - h + 120, cy - h * 0.5)),
        w,
        h,
      });
    }

    // Phones: a portrait map is taller than wide, so framing with the desktop 0.7 aspect left
    // wide realms (唐, 元) as a thin strip. Use the real map aspect and keep the box inside the
    // band not covered by the floating search button (top) and legend (bottom).
    _fitMobileBox(minX, minY, maxX, maxY) {
      const fit = (attempt = 0) => {
        this._cameraViewportRect = null;
        const r = this._getUnscaledSvgRect();
        if (!r || r.width < 40) return;
        // Mid-transition the map can still be a sliver; retry instead of framing against it.
        if (r.height < 120) {
          if (attempt < 6 && typeof setTimeout === 'function') setTimeout(() => fit(attempt + 1), 150);
          return;
        }
        const aspect = r.height / r.width;
        const [top, bottom] = this._mobileMapVisibleBand(r);
        const band = bottom - top;
        const spanW = Math.max(maxX - minX, (maxY - minY) / (aspect * band)) * 1.16;
        const w = Math.max(170, Math.min(1300, spanW));
        const h = w * aspect;
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        this._animateCameraTo({ x: cx - w * 0.5, y: cy - h * (top + band * 0.5), w, h });
      };
      // Measure only after a just-toggled bottom sheet has finished resizing the map.
      const wait = 260 - (Date.now() - (this._mobileSheetToggledAt || 0));
      if (wait > 0 && typeof setTimeout === 'function') setTimeout(fit, wait);
      else fit();
    }

    // [top, bottom] fractions of the map height left visible by the mobile floating chrome.
    _mobileMapVisibleBand(svgRect) {
      // Leave ~56px for the floating search button, but never more than 12% of a short map.
      const top = Math.min(0.12, 56 / svgRect.height);
      let bottom = 0.98;
      const legend = this.mapKey;
      if (legend && typeof legend.getBoundingClientRect === 'function') {
        const lr = legend.getBoundingClientRect();
        if (lr.height > 0 && lr.top > svgRect.top + svgRect.height * 0.35 && lr.top < svgRect.bottom) {
          bottom = Math.min(bottom, (lr.top - svgRect.top - 8) / svgRect.height);
        }
      }
      return [top, Math.max(top + 0.3, bottom)];
    }

    // ---------------- Polity Focus (regional / rival regimes) ----------------
    // A macro-era (e.g. 南北朝) contains several co-existing regimes. Polity focus re-targets the
    // chronicle pane at one regime's own lifeline. Identity is (snapshot title, year window): the same
    // title (宋, 齐, 吴, 魏) denotes different regimes in different eras.
    static get POLITY_PROFILES() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.POLITY_PROFILES) || [];
    }

    static get PERSON_PROFILES() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.PERSON_PROFILES) || [];
    }

    static get PERSON_TRACK_PALETTE() {
      return ['#9e3a26', '#355470', '#3d6654', '#6e435c'];
    }

    static get PLACE_LANDMARK_EVENTS() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS) || [];
    }

    static get STRATEGIC_PASSES() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.STRATEGIC_PASSES) || [];
    }

    static get PLACE_GAZETTEER() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.PLACE_GAZETTEER) || [];
    }

    static get CITY_LORE() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.CITY_LORE) || [];
    }

    static get HISTORICAL_JOURNEYS() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS) || [];
    }

    _polityWindow(desc) {
      return [
        desc.matchFrom !== undefined ? desc.matchFrom : desc.from,
        desc.matchTo !== undefined ? desc.matchTo : desc.to,
      ];
    }

    _polityInRange(desc, year) {
      if (!desc) return false;
      const [mf, mt] = this._polityWindow(desc);
      return year >= mf && year <= mt;
    }

    _polityPhaseRuns() {
      if (this._polityRunsCache) return this._polityRunsCache;
      const runs = [];
      for (const d of this.dynasties || []) {
        const phases =
          Array.isArray(d.phases) && d.phases.length
            ? d.phases
            : [{ snap: `s_${d.key}`, until: d.toYear + 1 }];
        let start = d.fromYear;
        for (let pi = 0; pi < phases.length; pi++) {
          const ph = phases[pi];
          const endY =
            pi === phases.length - 1
              ? Math.max(ph.until - 1, this._clampYearToDynasty(d, d.toYear))
              : ph.until - 1;
          runs.push({ dynasty: d, from: start, to: endY, snapKey: ph.snap });
          start = ph.until;
        }
      }
      this._polityRunsCache = runs;
      return runs;
    }

    _polityProfileFor(title, year) {
      if (!title) return null;
      for (const p of HistoricalAtlasController.POLITY_PROFILES) {
        if ((p.titles || []).includes(title) && this._polityInRange(p, year)) return p;
      }
      return null;
    }

    _polityPolsInSnap(desc, snap) {
      if (!desc || !snap) return [];
      return (snap.polities || []).filter(
        (p) => p.role !== 'neighbor' && desc.titles.includes(p.title)
      );
    }

    _resolvePolity(title, year) {
      const prof = this._polityProfileFor(title, year);
      if (prof) return { ...prof, curated: true };
      // Uncurated regimes (warlords, short-lived rivals) get the contiguous span in which the
      // title is drawn on the map around `year`.
      const runs = this._polityPhaseRuns().filter((r) => {
        const snap = this.snapshots && this.snapshots[r.snapKey];
        return snap && (snap.polities || []).some((p) => p.role !== 'neighbor' && p.title === title);
      });
      let from = year;
      let to = year;
      const hit = runs.find((r) => year >= r.from && year <= r.to);
      if (hit) {
        from = hit.from;
        to = hit.to;
        let grew = true;
        while (grew) {
          grew = false;
          for (const r of runs) {
            if (r.from < from && r.to >= from - 1) {
              from = r.from;
              grew = true;
            }
            if (r.to > to && r.from <= to + 1) {
              to = r.to;
              grew = true;
            }
          }
        }
      }
      const bare = title.replace(/[（(][^）)]*[）)]/g, '').trim();
      const inner = (title.match(/[（(]([^）)]*)[）)]/) || [])[1] || '';
      const stopKws = new Set([
        '北方', '河北', '江东', '荆州', '益州', '荆益', '荆扬', '交州', '兖豫', '幽州', '冀州', '凉州',
        '关陇', '汉中', '辽东', '西州', '湖南', '云南', '关中', '浙江', '河东', '内附', '日占', '荷占',
        '德租', '英租', '俄租', '日军侵占', '沙俄侵占', '孤悬坚守', '总制院辖', '驻藏大臣', '两广统一',
        '自治', '苏控', '北洋政府', '西南各系', '甘宁青',
      ]);
      const oneCharKws = {
        周: ['周威烈王', '周安王', '周室', '东周', '洛邑'],
        宋: ['宋国', '灭宋', '商丘'],
        鲁: ['鲁国', '曲阜', '邹邑'],
        越: ['越王', '越国', '灭越'],
        蜀: ['灭蜀', '蜀郡', '巴、蜀'],
        巴: ['灭巴', '巴、蜀', '巴郡'],
        代: ['代王', '奔代'],
        赵: ['赵王', '灭赵', '井陉'],
        齐: ['齐王', '田横', '韩信'],
        燕: ['燕王', '臧荼', '灭赵'],
        晋: ['司马炎', '代魏建晋', '三国归晋', '王濬'],
        元: ['大元', '元大都', '元军', '伯颜', '崖山'],
        清: ['大清', '皇太极', '松锦', '入关'],
      };
      const uncuratedExtraKws = {
        绿林军: ['绿林', '舂陵', '昆阳', '更始'],
        赤眉军: ['赤眉', '刘盆子', '成昌', '崤底'],
        隗嚣: ['隗嚣', '高平', '陇右', '窦融', '刘秀'],
        窦融: ['窦融', '河西', '高平', '隗嚣', '刘秀'],
        马腾: ['董卓', '长安', '凉州'],
        刘表: ['荆州', '隆中对', '赤壁', '三顾茅庐'],
        '刘繇 · 孙氏': ['孙策', '江东'],
        '唐 · 岐': ['李茂贞', '关中', '藩镇'],
        清源军: ['留从效', '陈洪进', '南唐', '纳土归宋'],
        方国珍: ['方国珍', '张士诚', '集庆'],
        陈友定: ['陈友定', '北伐', '统一江南'],
        '威海卫（英租）': ['强租', '胶州湾'],
        '九龙新界（英租）': ['新界', '强租'],
        '晋系（阎锡山）': ['南北军阀'],
        西北诸马: ['南北军阀', '直皖战争'],
        '新疆（杨增新）': ['南北军阀'],
        西南川滇黔桂各系: ['护法', '直皖战争', '广州', '孙中山'],
        '川滇黔军阀（刘湘 · 唐继尧）': ['南北军阀'],
      };
      const bareTokens = bare.split(/[·/、\s]+/);
      const parts = [
        bare,
        ...bareTokens,
        ...(!inner ? bareTokens.flatMap((t) => oneCharKws[t] || []) : []),
        ...inner.split(/[·/、\s]+/),
        ...(!inner ? oneCharKws[bare] || [] : []),
        ...(uncuratedExtraKws[title] || []),
      ];
      const keywords = [
        ...new Set(
          [title, ...parts]
            .map((s) => s.trim())
            .filter((s) => s.length >= 2 && !stopKws.has(s) && !/^\d/.test(s))
        ),
      ];
      return { key: `t:${title}@${from}`, zh: title, en: '', titles: [title], from, to, keywords, curated: false };
    }

    _polityStages(desc) {
      const [mf, mt] = this._polityWindow(desc);
      const stages = [];
      let lastPols = null;
      let lastSig = null;
      const sigOf = (list) =>
        list
          .map((p) => {
            const sh = p && p.shape;
            if (!sh || typeof sh !== 'object') return String(sh);
            let s = SHAPE_SIG_WEAK.get(sh);
            if (s === undefined) {
              s = JSON.stringify(sh);
              SHAPE_SIG_WEAK.set(sh, s);
            }
            return s;
          })
          .join('\x1f');
      for (const r of this._polityPhaseRuns()) {
        if (r.to < mf || r.from > mt) continue;
        const snap = this.snapshots && this.snapshots[r.snapKey];
        const pols = this._polityPolsInSnap(desc, snap);
        if (!pols.length) {
          lastPols = null;
          lastSig = null;
          continue;
        }
        const from = Math.max(r.from, mf);
        const to = Math.min(r.to, mt);
        if (lastPols && stages.length) {
          const sameShapeRef =
            pols.length === lastPols.length &&
            pols.every((p, i) => p && lastPols[i] && p.shape === lastPols[i].shape);
          if (sameShapeRef) {
            stages[stages.length - 1].to = to;
            continue;
          }
          const prevSig = lastSig !== null ? lastSig : (lastSig = sigOf(lastPols));
          const curSig = sigOf(pols);
          if (curSig === prevSig) {
            stages[stages.length - 1].to = to;
            lastPols = pols;
            continue;
          }
          lastPols = pols;
          lastSig = curSig;
        } else {
          lastPols = pols;
          lastSig = null;
        }
        stages.push({ from, to, snapKey: r.snapKey, title: pols[0].title, caption: snap.caption || '' });
      }
      return stages;
    }

    _polityEvents(desc) {
      const [rawMf, rawMt] = this._polityWindow(desc);
      const mf = desc.curated ? rawMf : rawMf - 1;
      const mt = desc.curated ? rawMt : rawMt + 1;
      const kws = (desc.keywords || []).filter(Boolean);
      if (!kws.length) return [];
      const matches = (text) => kws.some((k) => String(text || '').includes(k));
      const out = [];
      const seen = new Set();
      for (const d of this.dynasties || []) {
        for (const m of d.milestones || []) {
          if (m.year < mf || m.year > mt || !matches(m.headline)) continue;
          const sig = `${m.year}:${m.headline.slice(0, 12)}`;
          if (seen.has(sig)) continue;
          seen.add(sig);
          out.push({ year: m.year, dynasty: d, milestone: m, coord: m.coord || null });
        }
      }
      for (const e of HistoricalAtlasController.PLACE_LANDMARK_EVENTS) {
        if (e.year < mf || e.year > mt || !matches(e.zh)) continue;
        const sig = `${e.year}:${e.site || ''}`;
        if (seen.has(sig)) continue;
        if (
          out.some(
            (x) =>
              x.year === e.year &&
              x.coord &&
              e.coord &&
              Math.hypot(x.coord[0] - e.coord[0], x.coord[1] - e.coord[1]) < 0.6
          )
        ) {
          continue;
        }
        seen.add(sig);
        const d = (this.dynasties || []).find((x) => x.key === e.dynastyKey) || null;
        out.push({ year: e.year, dynasty: d, landmark: e, coord: e.coord || null });
      }
      out.sort((a, b) => a.year - b.year);
      return out;
    }

    _polityRulers(desc) {
      const en = this.locale === 'en';
      if (desc.rulersZh) return en ? desc.rulersEn || desc.rulersZh : this._zh(desc.rulersZh);
      const names = [];
      const prefixes = [desc.zh, ...(desc.titles || []), ...(desc.monarchPrefix || [])]
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
      const push = (zh, enName) => {
        if (!zh) return;
        let v = en ? enName || zh : zh;
        if (!en) {
          const px = prefixes.find((p) => v.startsWith(p) && v.length > p.length);
          if (px) v = v.slice(px.length);
          v = this._zh(v);
        }
        if (v && !names.includes(v)) names.push(v);
      };
      const track = (HistoricalAtlasController.REGIONAL_ERA_TRACKS || []).find(
        (t) =>
          (t.polities || []).some((p) => desc.titles.includes(p)) &&
          t.spans.length &&
          t.spans[0][0] <= desc.to &&
          t.until >= desc.from
      );
      if (track) {
        prefixes.unshift(track.regime);
        for (const s of track.spans) if (s[0] >= desc.from && s[0] <= desc.to) push(s[3], s[4]);
      } else if (Array.isArray(desc.monarchPrefix)) {
        for (const s of HistoricalAtlasController.CHINESE_ERA_SPANS) {
          if (s[0] < desc.from || s[0] > desc.to) continue;
          if (desc.monarchPrefix.some((px) => String(s[3]).startsWith(px))) push(s[3], s[4]);
        }
      }
      // English era tracks repeat the regime on every ruler ("Emp. Jingzong of W. Xia"); show it once.
      if (en && names.length > 1) {
        const suffix = (names[0].match(/ of [^→]+$/) || [])[0];
        if (suffix && names.every((n) => n.endsWith(suffix))) {
          return names.map((n) => n.slice(0, -suffix.length)).join(' → ');
        }
      }
      return names.join(' → ');
    }

    // The era's own regime (唐 in 唐, 宋 in 北宋, 汉 in 东汉) is what the era overview already
    // describes; it is not a "rival regime" and must not get a fabricated fallback profile.
    _isEraMainPolity(title, dynasty) {
      if (!dynasty || !title) return false;
      const t = String(title).replace(/[（(].*$/, '').trim();
      const eraTitle = String(dynasty.title || '');
      return (
        !!t &&
        (t === eraTitle ||
          (t.length === 1 && eraTitle.length === 2 && eraTitle.endsWith(t)) ||
          (t.length >= 2 && eraTitle.startsWith(t)))
      );
    }

    openPolity(title, opts = {}) {
      if (this.activeCorridorFocus) this.clearCorridorFocus({ renderLegend: false });
      if (this.activePerson && typeof this.closeGenealogyCard === 'function') {
        this.closeGenealogyCard({ skipMilestoneRestore: true });
      }
      this._scheduleUrlSync();
      const desc = this._resolvePolity(title, this.year);
      const cur = this.dynasties[this.dynastyIdx];
      const snap = this.snapshots[this._resolveSnapKey(cur, this.year)] || this.lastRenderedSnap;
      if (this.paneCollapsed) this.toggleChroniclePane(false);
      // The open event balloon would sit on top of the realm being focused.
      if (this.activeMilestone && this.milestoneBalloon) this.closeMilestoneBalloon();
      if (!desc.curated && this._isEraMainPolity(title, cur)) {
        // The era's own regime: its "profile" is the era overview, so focus the map instead.
        if (this.activePolity) this.closePolity();
        // On phones the bottom sheet would hide the very realm being focused.
        if (this._isMobileViewport() && this.mobileChronicleOpen) this.toggleMobileChronicle(false);
        this.eraFocus = { dynastyKey: cur.key };
        if (opts.zoom !== false) this._zoomToPolity(title, snap);
        this._pinChroniclePaneTop(() => !this.activePolity);
        this._setPolityFocus(null);
        this._lastLegendKey = null;
        if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
        if (!this._isLoreDetailLoaded()) {
          this._ensureLoreDetail().then(() => {
            if (
              this._isLoreDetailLoaded() &&
              this.eraFocus &&
              cur &&
              this.eraFocus.dynastyKey === cur.key &&
              !this.activePolity
            ) {
              this.openPolity(title, { ...opts, zoom: false });
            }
          });
        }
        return null;
      }
      this.eraFocus = null;
      // An embed has no chronicle pane, so never open the mobile bottom sheet over the map.
      if (!this.embed && this._isMobileViewport() && !this.mobileChronicleOpen) this.toggleMobileChronicle(true);
      const pol = this._polityPolsInSnap(desc, snap)[0];
      desc.tint = (pol && pol.tint) || '';
      desc.role = (pol && pol.role) || '';
      this.activePolity = desc;
      if (this.embed) this._syncEmbedBadge();
      if (pol && opts.zoom !== false) this._zoomToPolity(pol.title, snap);
      if (cur) this._renderChroniclePane(cur);
      this._pinChroniclePaneTop(() => this.activePolity === desc);
      this._setPolityFocus(null);
      this._lastLegendKey = null;
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      if (!this._fullSnapshotsLoaded) {
        this._ensureFullSnapshots().then(() => {
          const c = this.dynasties[this.dynastyIdx];
          if (this.activePolity === desc && c && this._fullSnapshotsLoaded) {
            const freshSnap = this.snapshots[this._resolveSnapKey(c, this.year)] || this.lastRenderedSnap;
            const freshPol = this._polityPolsInSnap(desc, freshSnap)[0];
            if (freshPol) {
              desc.tint = freshPol.tint || desc.tint;
              desc.role = freshPol.role || desc.role;
            }
            if (!desc.curated) {
              const refreshed = this._resolvePolity(title, this.year);
              if (refreshed) {
                desc.from = refreshed.from;
                desc.to = refreshed.to;
              }
            }
            this._renderChroniclePane(c);
          }
        });
      }
      if (!this._isLoreDetailLoaded()) {
        this._ensureLoreDetail().then(() => {
          if (this._isLoreDetailLoaded() && this.activePolity === desc) {
            this.openPolity(title, { ...opts, zoom: false });
          }
        });
      }
      return desc;
    }

    _pinChroniclePaneTop(stillValid) {
      const paneEl = this._id('chronicle-pane');
      if (this._chronicleScrollRaf && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this._chronicleScrollRaf);
        this._chronicleScrollRaf = null;
      }
      if (!paneEl) return;
      // An era-mode smooth scroll may still be in flight; only an explicit instant scroll cancels it.
      if (typeof paneEl.scrollTo !== 'function') {
        paneEl.scrollTop = 0;
        return;
      }
      paneEl.scrollTo({ top: 0, behavior: 'instant' });
      // Compositor-driven smooth scrolls can still land one frame later; re-pin for two frames.
      if (typeof requestAnimationFrame !== 'function') return;
      const repin = (left) =>
        requestAnimationFrame(() => {
          if (!stillValid()) return;
          if (paneEl.scrollTop > 0) paneEl.scrollTo({ top: 0, behavior: 'instant' });
          if (left > 1) repin(left - 1);
        });
      repin(2);
    }

    // Title of the era's own regime on the current map while it is focused, else null.
    _eraFocusTitle() {
      const cur = this.dynasties[this.dynastyIdx];
      if (!this.eraFocus || !cur || this.eraFocus.dynastyKey !== cur.key) return null;
      const snap = this.lastRenderedSnap;
      const pol = ((snap && snap.polities) || []).find(
        (p) => p.role !== 'neighbor' && this._isEraMainPolity(p.title, cur)
      );
      return pol ? pol.title : null;
    }

    clearEraFocus() {
      if (!this.eraFocus) return;
      this.eraFocus = null;
      this._setPolityFocus(null);
      this._lastLegendKey = null;
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
    }

    openPolityByKey(key) {
      const k = String(key || '').trim().toLowerCase();
      const prof = HistoricalAtlasController.POLITY_PROFILES.find(
        (p) => p.key === k || p.zh === key || String(p.en).toLowerCase() === k
      );
      if (!prof) {
        if (!this._isLoreDetailLoaded()) {
          return this._ensureLoreDetail().then(() =>
            this._isLoreDetailLoaded() ? this.openPolityByKey(key) : null
          );
        }
        return null;
      }
      const go = () => {
        const desc = { ...prof, curated: true };
        let y = this.year;
        const curSnap = this.snapshots[this._resolveSnapKey(this.dynasties[this.dynastyIdx], y)];
        if (!this._polityInRange(desc, y) || !this._polityPolsInSnap(desc, curSnap).length) {
          const stages = this._polityStages(desc);
          const st = stages.find((s) => s.to >= desc.from) || stages[0];
          y = st ? Math.max(st.from, Math.min(desc.from, st.to)) : desc.from;
          this.jumpToYear(y);
        }
        const snap = this.snapshots[this._resolveSnapKey(this.dynasties[this.dynastyIdx], this.year)];
        const pol = this._polityPolsInSnap(desc, snap)[0];
        return this.openPolity(pol ? pol.title : prof.titles[0]);
      };
      if (this._fullSnapshotsLoaded) return go();
      return this._ensureFullSnapshots().then(go);
    }

    closePolity() {
      if (!this.activePolity) return;
      this.activePolity = null;
      this._scheduleUrlSync();
      if (this.embed) this._syncEmbedBadge();
      this._resetPolityPaneChrome();
      const cur = this.dynasties[this.dynastyIdx];
      if (cur) this._renderChroniclePane(cur);
      this._setPolityFocus(null);
      this._lastLegendKey = null;
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      if (cur) this._syncAutoMilestoneBalloon(cur);
    }

    _resetPolityPaneChrome() {
      const pane = this._id('chronicle-pane');
      if (pane) {
        if (pane.classList) pane.classList.remove('is-polity-mode');
        if (pane.style && pane.style.removeProperty) pane.style.removeProperty('--dynasty-accent');
      }
      const back = this._id('polity-backbar');
      if (back && back.classList) back.classList.add('is-hidden');
      const extra = this._id('polity-extra');
      if (extra) {
        extra.innerHTML = '';
        if (extra.classList) extra.classList.add('is-hidden');
      }
      const heading = this._id('txt-milestones-heading');
      if (heading) heading.textContent = this.uiStr('events_h', '重大事件');
      const seatLabel = this._id('txt-seat-label');
      if (seatLabel) seatLabel.textContent = this.uiStr('capital_k', '都城');
      const titleEl = this._id('dynasty-title');
      if (titleEl && titleEl.classList) titleEl.classList.remove('is-long');
    }

    _uncuratedPolityMeta(desc, eraName, name, span) {
      const zh = desc.zh || '';
      if (/[（(](?:德租|英租|俄租|法租|租借)[）)]/.test(zh)) {
        return {
          seatZh: `${eraName} · 近代租借地`,
          seatEn: `Leased territory (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期列强强租之地，地图上可见于 ${span}。下方列出其辖境变迁与相关史事。`,
          summaryEn: `${name} was a foreign-leased territory drawn on the map during ${eraName} (${span}). Its mapped stages and related events are listed below.`,
        };
      }
      if (/[（(](?:日占|荷占|日军侵占|沙俄侵占)[）)]/.test(zh)) {
        return {
          seatZh: `${eraName} · 被占地区`,
          seatEn: `Occupied territory (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期被外力侵占或割占的地区，地图上可见于 ${span}。下方列出其范围变化与相关史事。`,
          summaryEn: `${name} represents territory under foreign occupation on the map during ${eraName} (${span}). Its mapped stages and related events are listed below.`,
        };
      }
      if (desc.role === 'protectorate' && /自治/.test(zh)) {
        return {
          seatZh: `${eraName} · 边疆自治地区`,
          seatEn: `Autonomous frontier (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期的边疆自治地区，地图上可见于 ${span}。下方列出其范围变迁与相关史事。`,
          summaryEn: `${name} appears as an autonomous frontier region on the map during ${eraName} (${span}). Its mapped stages and related events are listed below.`,
        };
      }
      if (desc.role === 'protectorate' && /破敌/.test(zh)) {
        return {
          seatZh: `${eraName} · 域外战事标注`,
          seatEn: `External campaign (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期的域外战事标注，地图上可见于 ${span}。下方列出相关史事。`,
          summaryEn: `${name} marks an external military campaign on the map during ${eraName} (${span}). Related events are listed below.`,
        };
      }
      if (desc.role === 'protectorate') {
        return {
          seatZh: `${eraName} · 边疆辖区`,
          seatEn: `Frontier jurisdiction (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期设置的边疆辖区或都护机构，地图上可见于 ${span}。下方列出其辖境变迁与相关史事。`,
          summaryEn: `${name} was a frontier jurisdiction or protectorate drawn on the map during ${eraName} (${span}). Its territorial stages and related events are listed below.`,
        };
      }
      return {
        seatZh: `${eraName} · 并立政权`,
        seatEn: `Regime within ${eraName}`,
        summaryZh: `「${zh}」为${eraName}时期并立的政权之一，地图上可见于 ${span}。下方列出其疆域变迁与相关史事。`,
        summaryEn: `${name} is one of the regimes drawn on the map during ${eraName} (${span}). Its territorial stages and related events are listed below.`,
      };
    }

    _polityRulerLabel(desc, en) {
      const k = desc && desc.key;
      if (k === 'taiwan_dutch' || k === 'manchukuo' || k === 'jp_occupied_china') {
        return en ? 'Authority' : this._zh('统治');
      }
      if (
        k === 'xiyu_duhufu' ||
        k === 'anxi_duhufu' ||
        k === 'anbei_duhufu' ||
        k === 'andong_duhufu' ||
        k === 'beiting_duhufu'
      ) {
        return en ? 'Governors' : this._zh('历任');
      }
      if (
        k === 'beiyang_wanxi' ||
        k === 'beiyang_zhixi' ||
        k === 'beiyang_fengxi' ||
        k === 'guangzhou_gov' ||
        k === 'shanganning' ||
        k === 'guiyijun' ||
        k === 'qingyuanjun' ||
        k === 'wupingjun' ||
        k === 'jinghai_jiaozhou' ||
        k === 'liangzhou_liugu' ||
        k === 'shixie' ||
        k === 'liuzhang' ||
        k === 'liubiao' ||
        k === 'yuanshao' ||
        k === 'zhanglu' ||
        k === 'gongsun_liaodong'
      ) {
        return en ? 'Leaders' : this._zh('主政');
      }
      return en ? 'Rulers' : this._zh('帝系');
    }

    _renderPolityPane(dynasty) {
      const desc = this.activePolity;
      const en = this.locale === 'en';
      const setText = (id, text) => {
        const el = this._id(id);
        if (el) el.textContent = text;
      };
      const pane = this._id('chronicle-pane');
      if (pane) {
        if (pane.classList) pane.classList.add('is-polity-mode');
        if (pane.style && pane.style.setProperty && desc.tint) {
          pane.style.setProperty('--dynasty-accent', desc.tint);
        }
      }
      const name = en ? desc.en || this.trTerm(desc.zh) : this._zh(desc.zh);
      const eraName = this.dynastyName(dynasty);
      const span = `${this.formatYear(desc.from, true)} — ${this.formatYear(desc.to, true)}`;
      const fallbackMeta = desc.curated ? null : this._uncuratedPolityMeta(desc, eraName, name, span);
      setText('dynasty-title', name);
      const titleEl = this._id('dynasty-title');
      if (titleEl && titleEl.classList) titleEl.classList.toggle('is-long', name.length > (en ? 18 : 4));
      setText('dynasty-span', desc.curated ? span : `${span}${en ? ' (on map)' : '（图中所见）'}`);
      // Uncurated regimes have no verified capital; label the row as the era instead.
      setText('txt-seat-label', desc.curated ? this.uiStr('capital_k', '都城') : en ? 'Era' : this._zh('时代'));
      setText(
        'dynasty-seat',
        desc.curated
          ? en
            ? desc.seatEn || desc.seatZh
            : this._zh(desc.seatZh)
          : en
            ? fallbackMeta.seatEn
            : this._zh(fallbackMeta.seatZh)
      );
      setText(
        'dynasty-summary',
        desc.curated
          ? en
            ? desc.summaryEn
            : this._zh(desc.summaryZh)
          : en
            ? fallbackMeta.summaryEn
            : this._zh(fallbackMeta.summaryZh)
      );
      setText(
        'txt-milestones-heading',
        en ? 'Related Events' : this._zh('相关大事')
      );

      const back = this._id('polity-backbar');
      if (back) {
        back.textContent = en ? `← ${eraName} overview` : this._zh(`← 返回${eraName}全景`);
        if (back.classList) back.classList.remove('is-hidden');
        if (!back._polityBound && back.addEventListener) {
          back._polityBound = true;
          back.addEventListener('click', () => this.closePolity());
        }
      }

      const stages = this._polityStages(desc);
      const polityMonarchs = this._getPolityMonarchs(desc);
      const rulers = polityMonarchs.length ? '' : this._polityRulers(desc);
      const extra = this._id('polity-extra');
      if (extra) {
        let html = '';
        if (rulers) {
          html += `<div class="polity-row"><span class="seat-tag">${escHtml(this._polityRulerLabel(desc, en))}</span><span class="polity-rulers">${escHtml(rulers)}</span></div>`;
        }
        if (stages.length) {
          const chips = stages
            .map(
              (s, i) =>
                `<button type="button" class="polity-stage-chip" data-idx="${i}" title="${escHtml(this.trTerm(s.caption))}">${escHtml(this.formatYear(s.from, true))}${s.to > s.from ? `–${escHtml(this.formatYear(s.to, true))}` : ''}</button>`
            )
            .join('');
          html += `<div class="polity-row polity-stages-row"><span class="seat-tag">${en ? 'Territory' : this._zh('疆域')}</span><span class="polity-stages">${chips}</span></div>`;
        }
        extra.innerHTML = html;
        if (extra.classList) extra.classList.toggle('is-hidden', !html);
        if (extra.querySelectorAll) {
          extra.querySelectorAll('.polity-stage-chip').forEach((btn) => {
            const st = stages[Number(btn.dataset.idx)];
            if (!st) return;
            btn.addEventListener('pointerenter', (e) => {
              if (e.pointerType !== 'touch') this._previewStageGhost(st.snapKey);
            });
            btn.addEventListener('pointerleave', (e) => {
              if (e.pointerType !== 'touch') this._clearPreviewGhost();
            });
            btn.addEventListener('click', () => {
              this.stopAutoplay();
              // Stages may begin before the formal founding (matchFrom); land on the founding year when possible.
              this.jumpToYear(desc.from <= st.to ? Math.max(st.from, desc.from) : st.from);
              const s = this.snapshots[st.snapKey];
              if (s) this._zoomToPolity(st.title, s);
            });
          });
        }
      }
      this._polityStagesCache = stages;
      this._renderMonarchSection(polityMonarchs, {
        scopeKey: `polity:${desc.key || desc.zh}`,
        toYear: desc.to,
        clampFn: (y) => Math.max(desc.from, Math.min(desc.to, y)),
      });

      const ul = this._id('milestone-list');
      if (ul) {
        ul.innerHTML = '';
        this._lastHighlightedMilestoneKey = null;
        const events = this._polityEvents(desc);
        this._polityEventsCache = events;
        for (const ev of events) {
          const li = document.createElement('li');
          const yrLabel = en ? this.formatYear(ev.year) : `${ev.year <= 0 ? '前' + -ev.year : ev.year} 年`;
          const text = ev.milestone
            ? this.milestoneHeadline(ev.dynasty, ev.milestone)
            : en
              ? ev.landmark.en || ev.landmark.zh
              : this._zh(ev.landmark.zh);
          li.innerHTML = `<span class="ev-yr">${yrLabel}</span><span>${text}</span>`;
          li.addEventListener('click', () => {
            this.stopAutoplay();
            if (window.innerWidth <= 900 && this.mobileChronicleOpen) this.toggleMobileChronicle(false);
            this.jumpToYear(ev.year);
            if (ev.milestone && ev.dynasty) this.openMilestoneBalloon(ev.dynasty, ev.milestone);
            if (ev.coord) this._panToward(ev.coord[0], ev.coord[1]);
          });
          ul.appendChild(li);
        }
        if (!events.length) {
          const li = document.createElement('li');
          li.className = 'polity-empty';
          li.innerHTML = `<span class="ev-yr">—</span><span>${
            en
              ? 'No dedicated chronicle entries yet; drag the timeline to watch its territory change.'
              : this._zh('暂无专属编年条目，可拖动时间轴查看其疆域演变。')
          }</span>`;
          ul.appendChild(li);
        }
      }
      this._highlightPolityEvent();
      if (this.locale === 'zh-tw' && pane) this._applyZhHantDom(pane);
    }

    _highlightPolityEvent() {
      const ul = this._id('milestone-list');
      const events = this._polityEventsCache || [];
      if (ul && ul.children) {
        let idx = -1;
        events.forEach((ev, i) => {
          if (ev.year <= this.year) idx = i;
        });
        Array.from(ul.children).forEach((el, i) => el.classList && el.classList.toggle('is-current', i === idx));
      }
      const extra = this._id('polity-extra');
      if (extra && extra.querySelectorAll) {
        const stages = this._polityStagesCache || [];
        extra.querySelectorAll('.polity-stage-chip').forEach((btn) => {
          const st = stages[Number(btn.dataset.idx)];
          btn.classList.toggle('is-current', Boolean(st && this.year >= st.from && this.year <= st.to));
        });
      }
    }

    _renderGhostDiff(refSnap, mode = 'fade') {
      if (!this.grpGhostDiff) return;
      if (this.ghostTimer) {
        clearTimeout(this.ghostTimer);
        this.ghostTimer = null;
      }
      this.grpGhostDiff.innerHTML = '';
      if (!refSnap || !Array.isArray(refSnap.polities)) return;
      const chkPol = this._id('chk-polities');
      if (chkPol && !chkPol.checked) return;

      const curSnap = this.lastRenderedSnap;
      const curNonNeighbors = ((curSnap && curSnap.polities) || []).filter(
        (p) => p.role !== 'neighbor'
      );
      const curPaths = new Set(
        curNonNeighbors.map((p) => `${p.title}:${this.projector.shapeToSvgPath(p.shape)}`)
      );
      const curShapes = new Set(
        curNonNeighbors.map((p) => this.projector.shapeToSvgPath(p.shape))
      );

      const candidates = refSnap.polities.filter((p) => p.role !== 'neighbor');
      const diffCandidates = candidates.filter((pol) => {
        const dStr = this.projector.shapeToSvgPath(pol.shape);
        return dStr && !curPaths.has(`${pol.title}:${dStr}`) && !curShapes.has(dStr);
      });
      const listToRender =
        diffCandidates.length > 0
          ? diffCandidates
          : mode === 'preview'
            ? candidates
            : [];

      let count = 0;
      for (const pol of listToRender) {
        const dStr = this.projector.shapeToSvgPath(pol.shape);
        if (!dStr) continue;
        const ghostPath = this._svgNode(
          'path',
          {
            d: dStr,
            class: `polity-ghost-path is-${pol.role || 'main'} ${mode === 'preview' ? 'is-preview' : 'is-fade'}`,
            stroke: pol.tint || '#b5452f',
          },
          this.grpGhostDiff
        );
        if (ghostPath && ghostPath.dataset) {
          ghostPath.dataset.polityTitle = pol.title || '';
          ghostPath.dataset.polityRole = pol.role || '';
        }
        count++;
      }
      if (count > 0 && mode === 'fade') {
        this.ghostTimer = setTimeout(() => {
          if (this.grpGhostDiff) this.grpGhostDiff.innerHTML = '';
          this.ghostTimer = null;
        }, 2850);
      }
    }

    _clearPreviewGhost() {
      this._previewGhostSnapKey = null;
      if (!this.grpGhostDiff || this.ghostTimer) return;
      this.grpGhostDiff.innerHTML = '';
    }

    _previewStageGhost(snapKey) {
      if (!snapKey || snapKey === this.activeSnapKey) return;
      this._previewGhostSnapKey = snapKey;
      const snap = this.snapshots && this.snapshots[snapKey];
      if (snap) {
        this._renderGhostDiff(snap, 'preview');
      } else if (!this._fullSnapshotsLoaded) {
        this._ensureFullSnapshots().then(() => {
          if (
            this._previewGhostSnapKey !== snapKey ||
            snapKey === this.activeSnapKey ||
            this.playing ||
            this.isScrubbing ||
            this.activePerson ||
            this.challenge
          ) {
            return;
          }
          const loaded = this.snapshots && this.snapshots[snapKey];
          if (loaded) this._renderGhostDiff(loaded, 'preview');
        });
      }
    }

    _stripLegendCaptionYear(raw) {
      if (!raw) return raw;
      let s = raw.trim();
      s = s.replace(
        /^(?:(?:c\.\s*)?(?:前\s*)?\d+\s*(?:BCE|CE|AD)?\s*(?:[—–\-]\s*(?:(?:前\s*)?\d+|今|Present))?\s*(?:BCE|CE|AD|年)?)\s*[·：:\-—–]\s*/i,
        ''
      );
      s = s.replace(
        /\s*（\s*(?:前\s*)?\d+(?:\s*[—–\-]\s*(?:(?:前\s*)?\d+|今))?\s*年?\s*[·：:]\s*([^）]+)）\s*$/,
        ' · $1'
      );
      s = s.replace(
        /\s*\(\s*(?:c\.\s*)?\d+\s*(?:BCE|CE|AD)?(?:\s*[—–\-]\s*(?:\d+|Present))?\s*(?:BCE|CE|AD)?\s*[:·]\s*([^)]+)\)\s*$/i,
        ' · $1'
      );
      s = s.replace(
        /\s*（\s*(?:前\s*)?\d+(?:\s*[—–\-]\s*(?:(?:前\s*)?\d+|今))?\s*年?\s*）\s*$/,
        ''
      );
      s = s.replace(
        /\s*\(\s*(?:c\.\s*)?\d+\s*(?:BCE|CE|AD)?(?:\s*[—–\-]\s*(?:\d+|Present))?\s*(?:BCE|CE|AD)?\s*\)\s*$/i,
        ''
      );
      return s.trim() || raw.trim();
    }

    _renderLegendBox(snap) {
      const curDyn = this.dynasties[this.dynastyIdx];
      let pIdx = -1;
      if (curDyn && Array.isArray(curDyn.phases) && curDyn.phases.length > 1) {
        pIdx = curDyn.phases.findIndex((ph) => this.year < ph.until);
        if (pIdx === -1) pIdx = curDyn.phases.length - 1;
      }
      const chkCorr = Boolean(this._id('chk-corridors') && this._id('chk-corridors').checked);
      const zhengHeWindow = this.year >= 1405 && this.year <= 1433 ? 1 : 0;
      const legendKey = `${this.dynastyIdx}:${pIdx}:${this._effectiveRenderedLocale()}:${
        chkCorr ? 1 : 0
      }:${this.activeCorridorMask || ''}:${zhengHeWindow}:${
        this.activePolity ? this.activePolity.key : ''
      }:${this._eraFocusTitle() || ''}:${
        this.activeCorridorFocus ? this.activeCorridorFocus.group : ''
      }`;
      if (
        this._lastLegendSnap === snap &&
        this._lastLegendKey === legendKey &&
        this.mapKey.firstChild
      ) {
        return;
      }
      this._lastLegendSnap = snap;
      this._lastLegendKey = legendKey;
      this.mapKey.innerHTML = '';
      this.mobileLegendOpen = Boolean(this.mobileLegendOpen);
      this.mapKey.classList.toggle('is-mobile-expanded', this.mobileLegendOpen);

      const bar = document.createElement('div');
      bar.className = 'key-phase-bar';

      if (curDyn && Array.isArray(curDyn.phases) && curDyn.phases.length > 1) {
        const phases = curDyn.phases;
        const phaseStart = (idx) => (idx <= 0 ? curDyn.fromYear : phases[idx - 1].until);
        const phaseEnd = (idx) =>
          idx === phases.length - 1
            ? Math.max(phases[idx].until - 1, this._clampYearToDynasty(curDyn, curDyn.toYear))
            : phases[idx].until - 1;
        const curSy = phaseStart(pIdx);
        const curEy = phaseEnd(pIdx);
        const spanText = `${this.formatYear(curSy, true)}—${this.formatYear(curEy, true)}`;

        const badge = document.createElement('span');
        badge.className = 'key-phase-badge';
        badge.textContent =
          this.locale === 'en'
            ? `${this.dynastyBadge(curDyn)} · Stage ${pIdx + 1}/${phases.length} (${spanText})`
            : `${this.dynastyBadge(curDyn)} · 阶段 ${pIdx + 1}/${phases.length} (${spanText})`;
        bar.appendChild(badge);

        const dots = document.createElement('div');
        dots.className = 'key-phase-dots';
        phases.forEach((ph, idx) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = `phase-dot${idx === pIdx ? ' is-active' : ''}`;
          const sy = phaseStart(idx);
          const ey = phaseEnd(idx);
          dot.title = `${this.formatYear(sy, true)} — ${this.formatYear(ey, true)}`;
          dot.addEventListener('pointerenter', (e) => {
            if (e.pointerType !== 'touch' && idx !== pIdx) this._previewStageGhost(ph.snap);
          });
          dot.addEventListener('pointerleave', (e) => {
            if (e.pointerType !== 'touch') this._clearPreviewGhost();
          });
          dot.addEventListener('click', () => {
            if (this.challenge) return;
            this.stopAutoplay();
            this.jumpToYear(sy);
          });
          dots.appendChild(dot);
        });
        bar.appendChild(dots);
      } else {
        bar.classList.add('is-single-phase');
        const badge = document.createElement('span');
        badge.className = 'key-phase-badge';
        badge.textContent = curDyn ? this.dynastyName(curDyn) : '';
        bar.appendChild(badge);
      }

      const mobToggle = document.createElement('button');
      mobToggle.type = 'button';
      mobToggle.className = 'key-mobile-toggle';
      const syncMobToggleLabel = () => {
        mobToggle.textContent = this.mobileLegendOpen
          ? this.locale === 'en'
            ? 'Less ▾'
            : '收起 ▾'
          : this.locale === 'en'
            ? 'Legend ▴'
            : '图例 ▴';
        mobToggle.setAttribute('aria-expanded', this.mobileLegendOpen ? 'true' : 'false');
      };
      syncMobToggleLabel();
      mobToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        this.mobileLegendOpen = !this.mobileLegendOpen;
        this.mapKey.classList.toggle('is-mobile-expanded', this.mobileLegendOpen);
        syncMobToggleLabel();
      });
      bar.appendChild(mobToggle);
      this.mapKey.appendChild(bar);

      if (snap.caption) {
        const h = document.createElement('div');
        h.className = 'key-heading';
        const hasPhaseSpan = Boolean(curDyn && Array.isArray(curDyn.phases) && curDyn.phases.length > 1);
        const rawCaption = this.trTerm(snap.caption);
        h.textContent = hasPhaseSpan ? this._stripLegendCaptionYear(rawCaption) : rawCaption;
        this.mapKey.appendChild(h);
      }
      const grid = document.createElement('div');
      grid.className = 'key-grid key-polities-grid';
      const core = (snap.polities || []).filter((p) => p.role !== 'neighbor');
      const hasNeighbors = (snap.polities || []).some((p) => p.role === 'neighbor');
      const eraFocusTitle = this.activePolity ? null : this._eraFocusTitle();
      const curDynForKey = this.dynasties[this.dynastyIdx];
      for (const p of core) {
        const entry = document.createElement('span');
        const isEraMain = this._isEraMainPolity(p.title, curDynForKey);
        const isEraFocused = eraFocusTitle === p.title;
        const isActive =
          isEraFocused || Boolean(this.activePolity && this.activePolity.titles.includes(p.title));
        entry.className = `key-entry is-interactive${isActive ? ' is-active' : ''}`;
        const en = this.locale === 'en';
        entry.title = isEraFocused
          ? en
            ? 'Click to clear the focus'
            : '点击取消聚焦'
          : isActive
            ? en
              ? 'Click to return to the era overview'
              : '点击返回时代全景'
            : isEraMain
              ? en
                ? 'Hover to highlight · Click to focus this era\'s realm'
                : '悬停高亮疆域 · 点击聚焦本朝疆域'
              : en
                ? 'Hover to highlight · Click for this regime\'s profile'
                : '悬停高亮疆域 · 点击查看该政权档案';
        const sw = document.createElement('i');
        sw.className = 'swatch';
        sw.style.color = p.tint;
        sw.style.background = `${p.tint}55`;
        if (p.role === 'protectorate') sw.style.borderStyle = 'dashed';
        entry.appendChild(sw);
        entry.appendChild(document.createTextNode(this._mapText(this.trTerm(p.title))));
        entry.addEventListener('pointerenter', (e) => {
          if (e.pointerType !== 'touch') this._setPolityFocus(p.title);
        });
        entry.addEventListener('click', () => {
          if (isEraFocused) this.clearEraFocus();
          else if (isActive) this.closePolity();
          else this.openPolity(p.title);
        });
        entry.setAttribute('role', 'button');
        entry.setAttribute('tabindex', '0');
        entry.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        entry.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          entry.click();
        });
        grid.appendChild(entry);
      }
      if (hasNeighbors) {
        const entry = document.createElement('span');
        entry.className = 'key-entry is-interactive key-neighbor-entry';
        entry.title =
          this.locale === 'en'
            ? 'Hover to highlight surrounding polities · Click to reset view'
            : '悬停高亮周边政权 · 点击复位全图';
        const sw = document.createElement('i');
        sw.className = 'swatch';
        sw.style.color = '#7a4b2a';
        sw.style.borderStyle = 'dashed';
        sw.style.background = 'rgba(168, 122, 76, 0.24)';
        entry.appendChild(sw);
        entry.appendChild(
          document.createTextNode(this.uiStr('leg_neighbor', '同期周边政权'))
        );
        entry.addEventListener('pointerenter', (e) => {
          if (e.pointerType !== 'touch') this._setPolityFocus('__neighbors__');
        });
        entry.addEventListener('click', () => this.resetCamera());
        grid.appendChild(entry);
      }
      // Cleared for the grid as a whole: per entry, crossing the gap between two entries
      // flashed the unfocused map in between.
      grid.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'touch') this._setPolityFocus(null);
      });
      if (grid.firstChild) this.mapKey.appendChild(grid);

      if (this._id('chk-corridors') && this._id('chk-corridors').checked) {
        const activeKinds = new Set();
        for (const c of this.corridors) {
          if (c.span && this.year >= c.span[0] && this.year <= c.span[1]) {
            activeKinds.add(c.kind);
          }
        }
        const hasActivePasses = curDyn && curDyn.key !== 'prc';
        if (activeKinds.size || hasActivePasses) {
          const row = document.createElement('div');
          row.className = 'key-grid key-corridors-grid';
          if (hasActivePasses) {
            const passChip = document.createElement('span');
            passChip.className = 'key-entry';
            const passLabel = this.locale === 'en' ? 'Strategic Passes' : '名关雄隘';
            passChip.innerHTML = `<svg width="13" height="10" viewBox="-4.6 -3.3 9.2 6.7"><path d="M-3.8,2.6 L-3.3,-0.9 L-3.3,-2.5 L-1.75,-2.5 L-1.75,-0.9 L-0.85,-0.9 L-0.85,-2.5 L0.85,-2.5 L0.85,-0.9 L1.75,-0.9 L1.75,-2.5 L3.3,-2.5 L3.3,-0.9 L3.8,2.6 L1.25,2.6 L1.25,1.1 A1.25,1.25 0 0,0 -1.25,1.1 L-1.25,2.6 Z" fill="#fdf6ea" stroke="#8c3b22" stroke-width="0.95" stroke-linejoin="round"/></svg>${passLabel}`;
            row.appendChild(passChip);
          }
          const seaLabel =
            this.year >= 1405 && this.year <= 1433
              ? this.uiStr('leg_sea', '海上丝路 / 郑和航线')
              : this.locale === 'en'
                ? 'Maritime Silk Road'
                : '海上丝绸之路';
          const meta = [
            ['wall', '#5a3826', '5 2', this.uiStr('leg_wall', '长城')],
            ['canal', '#1f6f8b', '6 2', this.uiStr('leg_canal', '大运河')],
            ['road', '#9c6317', '2 3', this.uiStr('leg_road', '陆上丝路 / 古道')],
            ['sea', '#2c5d8f', '2 3', seaLabel],
          ];
          const activeCorrGroups = new Set();
          for (const c of this.corridors) {
            if (!c.span || (this.year >= c.span[0] && this.year <= c.span[1])) {
              activeCorrGroups.add(this._corridorGroupOf(c));
            }
          }
          const isEn = this.locale === 'en';
          const focusedCorrGroup = this.activeCorridorFocus ? this.activeCorridorFocus.group : null;
          for (const [k, col, dash, label] of meta) {
            if (!activeKinds.has(k)) continue;
            const groupKey =
              k === 'road'
                ? activeCorrGroups.has('silk_land')
                  ? 'silk_land'
                  : 'zhidao'
                : k === 'sea'
                  ? 'silk_sea'
                  : k;
            const isFocused = focusedCorrGroup === groupKey;
            const s = document.createElement('span');
            s.className = `key-entry is-interactive${isFocused ? ' is-active' : ''}`;
            s.setAttribute('role', 'button');
            s.setAttribute('tabindex', '0');
            s.setAttribute('aria-pressed', isFocused ? 'true' : 'false');
            s.title = isFocused
              ? isEn
                ? 'Click to exit route focus'
                : '点击退出路线高亮'
              : isEn
                ? 'Hover to highlight · Click to lock route & stops'
                : '悬停高亮路线 · 点击锁定并查看沿线节点';
            s.innerHTML = `<svg width="18" height="8"><line x1="0" y1="4" x2="18" y2="4" stroke="${col}" stroke-width="2.2" stroke-dasharray="${dash}"/></svg>${label}`;
            s.addEventListener('pointerenter', (e) => {
              if (e.pointerType !== 'touch') this._setCorridorHoverPreview(groupKey);
            });
            s.addEventListener('click', () => {
              this.toggleCorridorFocus(groupKey, { fitView: true });
            });
            s.addEventListener('keydown', (e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              s.click();
            });
            row.appendChild(s);
          }
          row.addEventListener('pointerleave', (e) => {
            if (e.pointerType !== 'touch') this._setCorridorHoverPreview(null);
          });
          this.mapKey.appendChild(row);
        }
        if (this.activeCorridorFocus) {
          const isEn = this.locale === 'en';
          const fGroup = this.activeCorridorFocus.group;
          const focusBar = document.createElement('div');
          focusBar.className = 'key-corridor-focus-bar';
          const focusTitle = document.createElement('span');
          focusTitle.className = 'key-corridor-focus-title';
          focusTitle.textContent = this._corridorGroupLabel(fGroup, isEn);
          focusBar.appendChild(focusTitle);

          const addPersonShortcut = (personKey, labelZh, labelEn) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'key-corridor-btn';
            btn.textContent = isEn ? labelEn : labelZh;
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              this._openPerson(personKey, -1);
            });
            focusBar.appendChild(btn);
          };
          if (fGroup === 'silk_land') {
            addPersonShortcut('zhangqian', '张骞凿空西域', 'Zhang Qian');
            addPersonShortcut('xuanzang', '玄奘西行求法', 'Xuanzang');
          } else if (fGroup === 'silk_sea' && this.year >= 1405 && this.year <= 1433) {
            addPersonShortcut('zhenghe', '郑和', 'Zheng He');
          }
          const clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.className = 'key-corridor-btn is-clear';
          clearBtn.textContent = isEn ? 'Clear' : '退出聚焦';
          clearBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.clearCorridorFocus();
          });
          focusBar.appendChild(clearBtn);
          this.mapKey.appendChild(focusBar);
        }
      }
      if (this.locale === 'zh-tw') this._applyZhHantDom(this.mapKey);
      this.mapKey.style.display = this.mapKey.firstChild ? 'flex' : 'none';
    }

    // ---------------- Chronicle Sidebar ----------------
    _syncDocumentSeoMeta() {
      if (typeof document === 'undefined') return;
      const baseSiteUrl = 'https://deanchen.me/jiangshan-map/';
      const isEn = this.locale === 'en';
      const cur = this.dynasties && this.dynasties[this.dynastyIdx];
      let pageTitle = isEn
        ? this.uiStr('title', 'Jiangshan Atlas · Interactive Historical Atlas of China (403 BCE – Present)')
        : '江山时序 · 中国历史地图时间轴（战国至现代历代疆域、州郡政区与古今地名沿革）';
      let pageDesc = isEn
        ? 'Explore 2,400+ years of Chinese history from the Warring States (403 BCE) to the present across 18 eras, 200+ multi-stage territory snapshots, 500+ milestones, 700+ city landmarks, 20 strategic passes, and 130+ person chronicles.'
        : '交互式中国历史地图时间轴（公元前403年战国三家分晋至现代）：浏览18个朝代、200+幅多阶段历史疆域与州道政区快照、500+条编年大事、700+处城池地标、20座天下名关与百余位青史人物行迹。';
      let canonicalUrl = baseSiteUrl;

      if (this.challenge && this.challenge.variant === 'era' && !this.challenge.answered) {
        // Keep the blind-map round's secret dynasty and year out of document.title.
      } else if (this.activePerson) {
        const p = this.activePerson.profile;
        const pName = isEn ? p.en : p.zh;
        const isStory = Boolean(p && p.isStory);
        const paramKey = isStory ? 'event' : 'person';
        pageTitle = isEn
          ? `${pName} — ${isStory ? 'Event Storyline' : 'Historical Events'} Map · Jiangshan Atlas of China`
          : `${pName}${isStory ? '历史大事件全脉络' : '生平纪事地图'} · 江山时序中国历史地图`;
        pageDesc = isEn
          ? `Interactive spatio-temporal chronicle of ${pName} across ${this.activePerson.events.length} historical sites in the Jiangshan Atlas of China.`
          : `${pName}${isStory ? '' : '生平'} ${this.activePerson.events.length} 处历史事件时空落点、历代疆域与古今地名对照。`;
        canonicalUrl = `${baseSiteUrl}?${paramKey}=${encodeURIComponent(p.key)}${isEn ? '&lang=en' : ''}`;
      } else if (cur && this._bootDone) {
        const dName = this.dynastyName(cur);
        const dSpan = this.formatSpan(cur);
        const dSeat = this.dynastySeat(cur);
        const dSum = this.dynastySummary(cur);
        pageTitle = isEn
          ? `${dName} (${dSpan}) Map · Jiangshan Historical Atlas of China`
          : `${dName}历史地图（${dSpan}）疆域政区与古今地名 · 江山时序`;
        pageDesc = isEn
          ? `${dName} (${dSpan}) historical territory, administrative divisions & cities. Capital: ${dSeat}. ${dSum}`
          : `${dName}（${dSpan}）历史疆域与州郡政区地图。都城：${dSeat}。${dSum}`;
        const qParams = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
        if (qParams && qParams.has('year')) {
          canonicalUrl = `${baseSiteUrl}?year=${this.year}${isEn ? '&lang=en' : ''}`;
        } else if (isEn) {
          canonicalUrl = `${baseSiteUrl}?lang=en`;
        }
      }

      document.title = pageTitle;
      const setMeta = (id, attr, val) => {
        const el = this._id(id);
        if (el && val) el.setAttribute(attr, val);
      };
      setMeta('meta-description', 'content', pageDesc);
      setMeta('og-title', 'content', pageTitle);
      setMeta('og-description', 'content', pageDesc);
      setMeta('og-url', 'content', canonicalUrl);
      setMeta('tw-title', 'content', pageTitle);
      setMeta('tw-description', 'content', pageDesc);
      setMeta('lnk-canonical', 'href', canonicalUrl);
    }

    _syncSeoDirectoryLocale() {
      const nav = this._id('seo-atlas-directory');
      if (!nav) return;
      if (this.locale !== 'en') {
        nav.setAttribute('aria-label', '中国历代疆域、点人溯事与天下名关索引');
        if (nav.dataset.locale === 'en' && this._seoDirZhHtml !== undefined) {
          nav.innerHTML = this._seoDirZhHtml;
          nav.dataset.locale = 'zh';
        }
        delete nav.dataset.enDetail;
        return;
      }
      if (this._seoDirZhHtml === undefined) {
        this._seoDirZhHtml = nav.innerHTML;
      }
      const hasLoreDetail = this._isLoreDetailLoaded();
      if (nav.dataset.locale === 'en' && (!hasLoreDetail || nav.dataset.enDetail === '1')) return;
      nav.setAttribute(
        'aria-label',
        'Historical Dynasties, Person Chronicles & Strategic Passes Directory'
      );
      const baseSiteUrl = 'https://deanchen.me/jiangshan-map/';
      const dynItems = (this.dynasties || [])
        .map((d) => {
          const dName = this.dynastyName(d);
          const dSpan = this.formatSpan(d);
          const dSeat = this.dynastySeat(d);
          const dSum = this.dynastySummary(d);
          const focusY = d.focusYear !== undefined ? d.focusYear : d.fromYear;
          const isMod = d.key === 'roc' || d.key === 'prc';
          const cities = (d.settlements || [])
            .filter((s) => s.isCapital || s.tier === 1)
            .slice(0, 8)
            .map((s) => {
              const anc = isMod ? this.trModernCity(s.ancient) : this.trTerm(s.ancient);
              const mod = s.modern ? this.trModernCity(s.modern) : '';
              return mod && mod !== anc ? `${anc} (now ${mod})` : anc;
            })
            .join(', ');
          const events = (d.milestones || [])
            .slice(0, 6)
            .map((m) => `${this.formatYear(m.year)}: ${this.milestoneHeadline(d, m)}`)
            .join('; ');
          return `<li><a href="${baseSiteUrl}?year=${focusY}&amp;lang=en"><strong>${dName} Historical Map (${dSpan})</strong></a> — Capital: ${dSeat}. ${dSum}${cities ? ` Key cities: ${cities}.` : ''}${events ? ` Major events: ${events}.` : ''}</li>`;
        })
        .join('');
      const journeyItems = (HistoricalAtlasController.HISTORICAL_JOURNEYS || [])
        .map((j) => {
          const stopsStr = (j.stops || [])
            .map((s) => `${s.ancientEn} (${s.modernEn})`)
            .join(' → ');
          return `<li><a href="${baseSiteUrl}?person=${encodeURIComponent(j.key)}&amp;lang=en"><strong>${j.titleEn} (${j.spanEn})</strong></a> — Route stops: ${stopsStr}.</li>`;
        })
        .join('');
      const passItems = (HistoricalAtlasController.STRATEGIC_PASSES || [])
        .map((p) => {
          const y = p.focusYear !== undefined ? p.focusYear : p.appear || -200;
          const c0 = p.coord ? p.coord[0] : 110;
          const c1 = p.coord ? p.coord[1] : 34;
          const descSuffix = p.chokepointEn ? `: ${p.chokepointEn}` : '';
          return `<li><a href="${baseSiteUrl}?year=${y}&amp;trace=${c0},${c1}&amp;lang=en"><strong>${p.ancientEn} (now ${p.modernEn})</strong></a> — ${p.rangeEn}${descSuffix}</li>`;
        })
        .join('');
      nav.innerHTML =
        `<h2>Jiangshan Atlas: Historical Maps of China, Prefectures, Ancient &amp; Modern Place Names, and Major Events (403 BCE – Present)</h2>` +
        `<p>Interactive timeline atlas of Chinese history across 18 major eras—Warring States, Qin, Western Han, Eastern Han, Three Kingdoms, Western Jin, Eastern Jin &amp; Sixteen Kingdoms, Northern &amp; Southern Dynasties, Sui, Tang, Five Dynasties &amp; Ten Kingdoms, Northern Song (Liao &amp; Western Xia), Southern Song (Jin &amp; Mongol), Yuan, Ming, Qing, Republic of China, and People's Republic of China.</p>` +
        `<section><h3>1. Historical Dynasties &amp; Territories Directory</h3><ul>${dynItems}</ul></section>` +
        `<section><h3>2. Person Chronicles &amp; Life Routes</h3><ul>${journeyItems}</ul></section>` +
        `<section><h3>3. 20 Strategic Mountain &amp; River Passes</h3><ul>${passItems}</ul></section>`;
      nav.dataset.locale = 'en';
      nav.dataset.enDetail = hasLoreDetail ? '1' : '0';
    }

    _renderChroniclePane(dynasty) {
      if (this.eraFocus && (!dynasty || this.eraFocus.dynastyKey !== dynasty.key)) this.eraFocus = null;
      if (this.activePolity) {
        if (this._polityInRange(this.activePolity, this.year)) {
          this._renderPolityPane(dynasty);
          return;
        }
        this.activePolity = null;
        this._resetPolityPaneChrome();
        this._lastLegendKey = null;
        this._setPolityFocus(null);
        if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      }
      this._id('dynasty-title').textContent = this.dynastyName(dynasty);
      this._id('dynasty-span').textContent = this.formatSpan(dynasty);
      this._id('dynasty-seat').textContent = this.dynastySeat(dynasty);
      this._id('dynasty-summary').textContent = this.dynastySummary(dynasty);
      const tLnk = this._id('lnk-dynasty-topic');
      if (tLnk && dynasty && dynasty.key) {
        const en = this.locale === 'en';
        tLnk.href = `topics/${dynasty.key}.html`;
        tLnk.textContent = en ? 'Guide' : this._zh('图志');
        tLnk.title = en ? `${this.dynastyName(dynasty)} Guide` : this._zh(`${dynasty.title}专题图志`);
      }
      this._syncDocumentSeoMeta();

      const ul = this._id('milestone-list');
      ul.innerHTML = '';
      this._lastHighlightedMilestoneKey = null;
      for (const m of dynasty.milestones || []) {
        const li = document.createElement('li');
        const targetY = this._clampYearToDynasty(dynasty, m.year);
        const prevY = Math.max(dynasty.fromYear, targetY - 1);
        const targetSnapKey = this._resolveSnapKey(dynasty, targetY);
        const prevDyn = this.dynastyIdx > 0 ? this.dynasties[this.dynastyIdx - 1] : null;
        const prevSnapKey =
          m.year === dynasty.fromYear && prevDyn
            ? this._resolveSnapKey(prevDyn, prevDyn.toYear)
            : this._resolveSnapKey(dynasty, prevY);
        const snapShift =
          m.year === dynasty.fromYear ||
          targetSnapKey !== this._resolveSnapKey(dynasty, prevY);
        const cityShift =
          this._settlementMask(dynasty, targetY) !== this._settlementMask(dynasty, prevY);
        const corrShift = this.corridors.some((c) => c.span && c.span[0] === m.year);
        const hydroShift = this._hydroCourseMask(targetY) !== this._hydroCourseMask(prevY);
        const isMapChange = snapShift || cityShift || corrShift || hydroShift || m.year === dynasty.toYear;
        const yrLabel =
          this.locale === 'en'
            ? this.formatYear(m.year)
            : `${m.year <= 0 ? '前' + -m.year : m.year} 年`;
        const badge = isMapChange
          ? `<span class="ev-map-tag" title="${this.locale === 'en' ? 'Map territory, city, or river course changes at this year' : '此节点触发版图、城池或河道水系变化'}">${SVG_ICONS.mapChange}</span>`
          : '';
        const relicStopIdx = this._findRelicStopForMilestone(dynasty, m);
        const sealBadge =
          relicStopIdx !== null
            ? `<button type="button" class="ev-seal-tag" title="${this.locale === 'en' ? 'Heirloom Seal of the Realm — click to trace across dynasties' : '传国玉玺流转节点 · 点击查看历代流转轨迹'}">${this.locale === 'en' ? 'Seal' : '玺'}</button>`
            : '';
        const storyHit = this._findStoryForMilestone(dynasty, m);
        const storyBadge = storyHit
          ? `<button type="button" class="ev-seal-tag ev-story-tag" title="${this.locale === 'en' ? 'Event Storyline — click to trace the full multi-act campaign' : `大事件全脉络 · 点击展开「${storyHit.titleZh || '大事件'}」时空推演`}">${this.locale === 'en' ? 'Story' : '始末'}</button>`
          : '';
        li.innerHTML = `<span class="ev-yr">${yrLabel}</span><span>${this.milestoneHeadline(dynasty, m)}${badge}${sealBadge}${storyBadge}</span>`;
        const sealBtn = li.querySelector('.ev-seal-tag:not(.ev-story-tag)');
        if (sealBtn && relicStopIdx !== null) {
          sealBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (window.innerWidth <= 900 && this.mobileChronicleOpen) {
              this.toggleMobileChronicle(false);
            }
            this._openPerson('yuxi', relicStopIdx);
          });
        }
        const storyBtn = li.querySelector('.ev-story-tag');
        if (storyBtn && storyHit) {
          storyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (window.innerWidth <= 900 && this.mobileChronicleOpen) {
              this.toggleMobileChronicle(false);
            }
            this._openPerson(storyHit.key, storyHit.stopIdx);
          });
        }
        li.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'touch') return;
          if (targetSnapKey && targetSnapKey !== this.activeSnapKey) {
            this._previewStageGhost(targetSnapKey);
          } else if (snapShift && prevSnapKey && prevSnapKey !== this.activeSnapKey) {
            this._previewStageGhost(prevSnapKey);
          }
        });
        li.addEventListener('pointerleave', (e) => {
          if (e.pointerType !== 'touch') this._clearPreviewGhost();
        });
        li.addEventListener('click', () => {
          this.stopAutoplay();
          if (window.innerWidth <= 900 && this.mobileChronicleOpen) {
            this.toggleMobileChronicle(false);
          }
          this._suppressChronicleAutoScroll = true;
          try {
            this.jumpToYear(targetY);
            this.openMilestoneBalloon(dynasty, m);
          } finally {
            this._suppressChronicleAutoScroll = false;
          }
          this._frameMilestoneAnchors(dynasty, m, {
            isMapChange: Boolean(snapShift || m.year === dynasty.toYear),
          });
        });
        ul.appendChild(li);
      }
      this._updateMobileChronicleBtn(dynasty);
      this._renderDynastyMonarchs(dynasty);
      this._highlightCurrentMilestone(dynasty);
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('chronicle-pane'));
    }

    _buildMonarchProfileMap() {
      const loreData = (typeof window !== 'undefined' && window.ATLAS_LORE_DATA) || {};
      const profiles = (loreData.PERSON_PROFILES || []).filter((p) => !p.isStory && !p.isRelic);
      const map = new Map();
      for (const p of profiles) {
        if (p.zh && !map.has(p.zh)) map.set(p.zh, p.key);
        if (Array.isArray(p.aliases)) {
          for (const al of p.aliases) {
            if (al && !map.has(al)) map.set(al, p.key);
          }
        }
      }
      return map;
    }

    _collectMonarchsFromSpans(spans, { matchFn, endBoundYear, stripFn, eraPrefixRe, minYear = -Infinity, maxYear = Infinity }) {
      const loreData = (typeof window !== 'undefined' && window.ATLAS_LORE_DATA) || {};
      const personalNames = loreData.MONARCH_PERSONAL_NAMES || {};
      const profileByToken = this._buildMonarchProfileMap();
      const runs = [];
      for (let i = 0; i < spans.length; i++) {
        const s = spans[i];
        const [y, eraZh, , mzh, men] = s;
        if (!matchFn(s) || y > maxYear) continue;
        const raw = mzh || eraZh;
        if (!raw) continue;
        let run = runs.length ? runs[runs.length - 1] : null;
        if (!run || run.raw !== raw || run.endSpanIdx !== i - 1) {
          run = { raw, en: men || raw, from: y, startSpanIdx: i, endSpanIdx: i, eras: [] };
          runs.push(run);
        } else {
          run.endSpanIdx = i;
        }
        if (eraPrefixRe && eraZh && eraZh !== raw) {
          const cleanEra = eraZh.replace(eraPrefixRe, '');
          if (cleanEra && !run.eras.includes(cleanEra)) run.eras.push(cleanEra);
        }
      }
      const list = [];
      for (const run of runs) {
        const nextSpan = spans[run.endSpanIdx + 1];
        let to = nextSpan ? Math.min(nextSpan[0] - 1, endBoundYear) : endBoundYear;
        if (to === 0) to = -1;
        if (to < run.from) to = run.from;
        if (to < minYear || run.from > maxYear) continue;
        const pname = personalNames[run.raw] || '';
        const titleZh = stripFn ? stripFn(run.raw, pname) : run.raw;
        let finalTitle = titleZh;
        let displayPersonal = pname;
        if (run.raw === '武周武则天') {
          finalTitle = '武周';
          displayPersonal = '武则天';
        } else if (run.raw === '西汉孺子婴') {
          finalTitle = '孺子';
        } else if (pname && finalTitle === pname && run.raw.endsWith(pname) && run.raw.length > pname.length) {
          finalTitle = run.raw.slice(0, run.raw.length - pname.length);
        } else if (pname && finalTitle.endsWith(pname) && finalTitle.length > pname.length) {
          finalTitle = finalTitle.slice(0, finalTitle.length - pname.length);
        }
        const personKey = profileByToken.get(run.raw) || (pname ? profileByToken.get(pname) : null) || null;
        list.push({
          raw: run.raw,
          titleZh: finalTitle,
          personalName: displayPersonal,
          en: run.en,
          from: run.from,
          to,
          eras: run.eras,
          personKey,
        });
      }
      return list;
    }

    _getDynastyMonarchs(dynasty) {
      if (!dynasty || !dynasty.key) return [];
      const MATCHERS = {
        qin: { match: (m, y) => /^秦/.test(m) && y >= -221, strip: /^秦/ },
        xihan: { match: (m) => /^(?:汉高帝|西汉|新莽|汉更始帝)/.test(m), strip: /^(?:西汉|汉)/ },
        donghan: { match: (m) => /^东汉/.test(m), strip: /^东汉/ },
        sanguo: { match: (m) => /^魏/.test(m), strip: null },
        xijin: { match: (m) => /^西晋/.test(m), strip: /^西晋/ },
        dongjin: { match: (m) => /^东晋/.test(m), strip: /^东晋/ },
        nanbei: { match: (m) => /^南朝/.test(m), strip: /^南朝/ },
        sui: { match: (m) => /^隋/.test(m), strip: /^隋/ },
        tang: { match: (m) => /^(?:唐|武周)/.test(m), strip: /^唐/ },
        wudai: { match: (m) => /^后(?:梁|唐|晋|汉|周)/.test(m), strip: null },
        beisong: { match: (m) => /^北宋/.test(m), strip: /^北宋/ },
        nansong: { match: (m) => /^南宋/.test(m), strip: /^南宋/ },
        yuan: { match: (m) => /^元/.test(m), strip: /^元/ },
        ming: { match: (m) => /^明/.test(m), strip: /^明/ },
        qing: { match: (m) => /^清/.test(m), strip: /^清/ },
      };
      const cfg = MATCHERS[dynasty.key];
      if (!cfg) return [];
      const spans = HistoricalAtlasController.CHINESE_ERA_SPANS || [];
      const ERA_PREFIX_RE = /^(?:南朝宋|南朝齐|南朝梁|南朝陈|后梁|后唐|后晋|后汉|后周|西汉|东汉|新莽|西晋|东晋|北宋|南宋|武周|汉|秦|魏|隋|唐|元|明|清)/;
      return this._collectMonarchsFromSpans(spans, {
        matchFn: ([y, , , mzh]) => Boolean(mzh && cfg.match(mzh, y)),
        endBoundYear: dynasty.toYear,
        stripFn: cfg.strip ? (raw) => raw.replace(cfg.strip, '') : null,
        eraPrefixRe: ERA_PREFIX_RE,
      });
    }

    _getPolityMonarchs(desc) {
      if (!desc || desc.from >= 1912) return [];
      const titles = Array.isArray(desc.titles) ? desc.titles : [];
      const track = (HistoricalAtlasController.REGIONAL_ERA_TRACKS || []).find(
        (t) =>
          (t.polities || []).some((p) => titles.includes(p)) &&
          t.spans.length &&
          t.spans[0][0] <= desc.to &&
          t.until >= desc.from
      );
      let spans = null;
      let matchFn = null;
      if (track) {
        spans = track.spans;
        matchFn = ([y]) => y <= desc.to;
      } else if (Array.isArray(desc.monarchPrefix) && desc.monarchPrefix.length) {
        spans = HistoricalAtlasController.CHINESE_ERA_SPANS || [];
        matchFn = ([y, , , mzh]) =>
          y <= desc.to && desc.monarchPrefix.some((px) => String(mzh || '').startsWith(px));
      }
      if (!spans) return [];
      const prefixes = [
        track && track.regime,
        desc.zh,
        ...titles,
        ...(desc.monarchPrefix || []),
        '南朝宋', '南朝齐', '南朝梁', '南朝陈',
        '后梁', '后唐', '后晋', '后汉', '后周',
        '武周', '清', '元', '吴',
      ]
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
      const endBoundYear = track ? Math.min(track.until || desc.to, desc.to) : desc.to;
      const list = this._collectMonarchsFromSpans(spans, {
        matchFn,
        endBoundYear,
        minYear: desc.from,
        maxYear: desc.to,
        stripFn: (raw) => {
          const px = prefixes.find((p) => raw.startsWith(p) && raw.length > p.length);
          return px ? raw.slice(px.length) : raw;
        },
        eraPrefixRe: null,
      });
      if (list.length > 1) {
        const suffix = (list[0].en.match(/ of [^→]+$/) || [])[0];
        if (suffix && list.every((r) => r.en.endsWith(suffix))) {
          for (const r of list) r.en = r.en.slice(0, -suffix.length);
        }
      }
      return list;
    }

    _formatMonarchSpan(from, to) {
      if (this.locale === 'en') {
        if (from === to) return from < 0 ? `${Math.abs(from)} BCE` : `${from}`;
        if (from < 0 && to < 0) return `${Math.abs(from)}–${Math.abs(to)} BCE`;
        if (from < 0) return `${Math.abs(from)} BCE–${to}`;
        return `${from}–${to}`;
      }
      const f = from < 0 ? `前${Math.abs(from)}` : `${from}`;
      const t = to < 0 ? `前${Math.abs(to)}` : `${to}`;
      return from === to ? f : `${f}–${t}`;
    }

    _renderDynastyMonarchs(dynasty) {
      const list = !this.activePolity ? this._getDynastyMonarchs(dynasty) : [];
      this._renderMonarchSection(list, {
        scopeKey: dynasty ? `dynasty:${dynasty.key}` : '',
        toYear: dynasty ? dynasty.toYear : null,
        clampFn: (y) => this._clampYearToDynasty(dynasty, y),
      });
    }

    _renderMonarchSection(list, { scopeKey = '', toYear = null, clampFn = (y) => y } = {}) {
      const wrap = this._id('dynasty-monarchs');
      const toggle = this._id('btn-monarchs-toggle');
      const ul = this._id('dynasty-monarchs-list');
      const labelEl = this._id('txt-monarchs-label');
      const metaEl = this._id('txt-monarchs-meta');
      if (!wrap || !toggle || !ul) return;
      if (!list.length) {
        this._monarchsScopeKey = scopeKey;
        wrap.classList.add('is-hidden');
        ul.innerHTML = '';
        ul.classList.add('is-hidden');
        toggle.setAttribute('aria-expanded', 'false');
        return;
      }
      const sameScope = scopeKey && this._monarchsScopeKey === scopeKey;
      const keepOpen = sameScope && toggle.getAttribute('aria-expanded') === 'true';
      this._monarchsScopeKey = scopeKey;
      wrap.classList.remove('is-hidden');
      const en = this.locale === 'en';
      if (labelEl) labelEl.textContent = en ? 'Rulers & Reigns' : this._zh('历代帝王');
      if (metaEl) metaEl.textContent = en ? `${list.length}` : `${list.length} ${this._zh('位')}`;
      ul.classList.toggle('is-hidden', !keepOpen);
      toggle.setAttribute('aria-expanded', keepOpen ? 'true' : 'false');
      if (!toggle._monarchBound) {
        toggle._monarchBound = true;
        toggle.addEventListener('click', () => {
          const open = ul.classList.toggle('is-hidden') === false;
          toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
          if (open) {
            const cur = ul.querySelector('li.is-current');
            if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
          }
        });
      }
      ul.innerHTML = '';
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        const li = document.createElement('li');
        li.dataset.from = String(m.from);
        li.dataset.to = String(m.to);
        if (i === list.length - 1) li.dataset.last = '1';
        li.tabIndex = 0;

        const nameGroup = document.createElement('span');
        nameGroup.className = 'monarch-name-group';
        if (en) {
          if (m.personKey) {
            const a = document.createElement('a');
            a.className = 'monarch-person-link';
            a.href = `?person=${encodeURIComponent(m.personKey)}`;
            a.textContent = m.en;
            a.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (window.innerWidth <= 900 && this.mobileChronicleOpen) {
                this.toggleMobileChronicle(false);
              }
              this._openPerson(m.personKey);
            });
            nameGroup.appendChild(a);
          } else {
            const sp = document.createElement('span');
            sp.className = 'monarch-title';
            sp.textContent = m.en;
            nameGroup.appendChild(sp);
          }
        } else {
          const tSpan = document.createElement('span');
          tSpan.className = 'monarch-title';
          tSpan.textContent = this._zh(m.titleZh);
          nameGroup.appendChild(tSpan);
          if (m.personalName) {
            if (m.personKey) {
              const a = document.createElement('a');
              a.className = 'monarch-person-link';
              a.href = `?person=${encodeURIComponent(m.personKey)}`;
              a.textContent = this._zh(m.personalName);
              a.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (window.innerWidth <= 900 && this.mobileChronicleOpen) {
                  this.toggleMobileChronicle(false);
                }
                this._openPerson(m.personKey);
              });
              nameGroup.appendChild(a);
            } else {
              const pSpan = document.createElement('span');
              pSpan.className = 'monarch-person';
              pSpan.textContent = this._zh(m.personalName);
              nameGroup.appendChild(pSpan);
            }
          }
        }
        const yrSpan = document.createElement('span');
        yrSpan.className = 'monarch-span';
        yrSpan.textContent = this._formatMonarchSpan(m.from, m.to);
        li.appendChild(nameGroup);
        li.appendChild(yrSpan);

        const jumpFn = () => {
          this.stopAutoplay();
          if (window.innerWidth <= 900 && this.mobileChronicleOpen) {
            this.toggleMobileChronicle(false);
          }
          const targetY = clampFn(m.from);
          this._suppressChronicleAutoScroll = true;
          try {
            this.jumpToYear(targetY);
          } finally {
            this._suppressChronicleAutoScroll = false;
          }
        };
        li.addEventListener('click', jumpFn);
        li.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            jumpFn();
          }
        });
        ul.appendChild(li);
      }
      this._syncDynastyMonarchHighlight(toYear);
    }

    _syncDynastyMonarchHighlight(toYearOrDynasty) {
      const listEl = this._id('dynasty-monarchs-list');
      if (!listEl || !listEl.children.length) return;
      const y = this.year;
      const dTo =
        typeof toYearOrDynasty === 'number'
          ? toYearOrDynasty
          : toYearOrDynasty && typeof toYearOrDynasty.toYear === 'number'
            ? toYearOrDynasty.toYear
            : null;
      Array.from(listEl.children).forEach((el) => {
        const f = Number(el.dataset.from);
        const t = Number(el.dataset.to);
        const isLastBoundary = el.dataset.last === '1' && dTo !== null && y === dTo;
        const active = Number.isFinite(f) && Number.isFinite(t) && ((y >= f && y <= t) || isLastBoundary);
        el.classList.toggle('is-current', active);
      });
    }

    _highlightCurrentMilestone(dynasty) {
      if (this.activePolity) {
        if (this._polityInRange(this.activePolity, this.year)) {
          this._highlightPolityEvent();
          this._syncDynastyMonarchHighlight(this.activePolity.to);
        } else {
          this.closePolity();
        }
        return;
      }
      const listEl = this._id('milestone-list');
      if (!listEl) return;
      const items = listEl.children;
      if (!items.length) return;
      const activeIdx = this._activeMilestoneIndex(dynasty);
      this._syncDynastyMonarchHighlight(dynasty);
      const hlKey = `${dynasty ? dynasty.key : ''}:${activeIdx}`;
      if (this._lastHighlightedMilestoneKey === hlKey) return;
      this._lastHighlightedMilestoneKey = hlKey;
      Array.from(items).forEach((el, idx) =>
        el.classList.toggle('is-current', idx === activeIdx)
      );
      this._syncMilestoneSource(dynasty);
      const pane = this._id('chronicle-pane');
      if (!pane || this.paneCollapsed) return;
      if (this._isMobileViewport() && !this.mobileChronicleOpen) {
        return;
      }
      const suppressCenterScroll = Boolean(this._suppressChronicleAutoScroll);
      if (this._chronicleScrollRaf) {
        cancelAnimationFrame(this._chronicleScrollRaf);
        this._chronicleScrollRaf = null;
      }
      if (typeof requestAnimationFrame === 'function') {
        this._chronicleScrollRaf = requestAnimationFrame(() => {
          this._chronicleScrollRaf = null;
          if (suppressCenterScroll) {
            if (items[activeIdx] && pane.scrollHeight > pane.clientHeight) {
              const el = items[activeIdx];
              const elTop = el.offsetTop - pane.offsetTop;
              const elBottom = elTop + el.offsetHeight;
              const viewTop = pane.scrollTop;
              const viewBottom = viewTop + pane.clientHeight;
              if (elTop < viewTop) {
                pane.scrollTo({ top: Math.max(0, elTop - 8), behavior: 'smooth' });
              } else if (elBottom > viewBottom) {
                pane.scrollTo({
                  top: Math.max(0, elBottom - pane.clientHeight + 8),
                  behavior: 'smooth',
                });
              }
            }
            return;
          }
          this._scrollCurrentMilestoneIntoView(pane, activeIdx, 'smooth');
        });
      }
    }

    _scrollCurrentMilestoneIntoView(pane, activeIdx, behavior = 'smooth') {
      const listEl = this._id('milestone-list');
      if (!pane || !listEl || activeIdx < 0) return;
      const items = listEl.children;
      if (!items || !items[activeIdx]) return;
      if (activeIdx === 0) {
        if (pane.scrollTop > 0) {
          if (typeof pane.scrollTo === 'function') {
            pane.scrollTo({ top: 0, behavior });
          } else {
            pane.scrollTop = 0;
          }
        }
        return;
      }
      if (pane.scrollHeight <= pane.clientHeight) return;
      const el = items[activeIdx];
      const banner = this._id('dynasty-banner-bar');
      const bannerH = (banner && banner.offsetHeight) || 0;
      const elTop = el.offsetTop - pane.offsetTop;
      const headroom = Math.max(bannerH + 10, pane.clientHeight * 0.34);
      const targetTop = Math.max(0, elTop - headroom);
      if (typeof pane.scrollTo === 'function') {
        pane.scrollTo({ top: targetTop, behavior });
      } else {
        pane.scrollTop = targetTop;
      }
    }

    // Place Genealogy & Person Chronicles methods are lazy-loaded via js/atlas_genealogy.js & js/atlas_person.js.
    closeGenealogyCard(opts = {}) {
      const wasPerson = Boolean(this.activePerson);
      this._clearLazyRetryListener();
      if (typeof this._clearActiveTrace === 'function') this._clearActiveTrace();
      if (typeof this._clearActivePerson === 'function') this._clearActivePerson();
      if (typeof this.toggleGenealogySheetExpand === 'function') this.toggleGenealogySheetExpand(false);
      const cardEl = this._id('genealogy-card');
      if (cardEl) cardEl.classList.add('is-hidden');
      const loreEl = this._id('genealogy-lore');
      if (loreEl) {
        loreEl.innerHTML = '';
        loreEl.classList.add('is-hidden');
      }
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.remove('has-active-genealogy');
      this._syncMobileOverlayState();
      if (Array.isArray(this.activeCustomRoute) && this.customRouteStopIdx >= 0) {
        this.customRouteStopIdx = -1;
        this._drawCustomRouteOverlay(this.activeCustomRoute);
        this._renderCustomRouteCard();
      }
      if (this.activeMilestone) {
        this._positionMilestoneBalloon();
      } else if (
        wasPerson &&
        !(opts && opts.skipMilestoneRestore) &&
        !this.challenge &&
        !this.activePolity
      ) {
        this._cameraViewportRect = null;
        const cur = this.dynasties && this.dynasties[this.dynastyIdx];
        if (cur) this._syncAutoMilestoneBalloon(cur);
      }
    }

    _findNearestTouchNode(clientX, clientY, maxPx = 22) {
      const rect = this._cameraViewportRect || this.svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return { settlementEl: null, milestoneEl: null };
      this._cameraViewportRect = rect;
      const [sx, sy] = this._clientToSvgPoint(clientX, clientY);
      const scale = Math.min(rect.width / this.camera.w, rect.height / this.camera.h);
      let bestSettle = null;
      let bestSettlePx = maxPx;
      if (this.grpSettlements && !this.grpSettlements.classList.contains('is-hidden')) {
        const showTier2 = this.svg.classList.contains('is-zoomed-cities');
        this.grpSettlements.querySelectorAll('.settlement-node').forEach((node) => {
          if (
            !showTier2 &&
            node.classList.contains('is-tier2') &&
            !node.classList.contains('is-trace-city')
          ) {
            return;
          }
          const dPx = Math.hypot(Number(node.dataset.x) - sx, Number(node.dataset.y) - sy) * scale;
          if (dPx <= bestSettlePx) {
            bestSettlePx = dPx;
            bestSettle = node;
          }
        });
      }
      let bestMile = null;
      let bestMilePx = maxPx;
      if (this.grpMilestones && !this.grpMilestones.classList.contains('is-hidden')) {
        this.grpMilestones.querySelectorAll('.milestone-pin').forEach((pin) => {
          if (
            pin.classList.contains('is-future') ||
            (pin.classList.contains('is-past-occluded') && !pin.classList.contains('is-active')) ||
            (pin.classList.contains('is-secondary-pin') &&
              !pin.classList.contains('is-current') &&
              !pin.classList.contains('is-active'))
          ) {
            return;
          }
          const dPx = Math.hypot(Number(pin.dataset.x) - sx, Number(pin.dataset.y) - sy) * scale;
          if (dPx <= bestMilePx) {
            bestMilePx = dPx;
            bestMile = pin;
          }
        });
      }
      return { settlementEl: bestSettle, milestoneEl: bestMile };
    }

    /** Polity containing the point, preferring Chinese regimes over peripheral neighbors. */
    _polityAt(lng, lat, snap) {
      const polities = (snap && snap.polities) || [];
      return (
        polities.find((p) => p.role !== 'neighbor' && MercatorProjector.pointInShape(lng, lat, p.shape)) ||
        polities.find((p) => p.role === 'neighbor' && MercatorProjector.pointInShape(lng, lat, p.shape)) ||
        null
      );
    }

    // Join chapters of one cited work cleanly, omitting repeated "卷" after the first.
    _formatMilestoneChapters(chapters) {
      const list = (chapters || []).filter(Boolean);
      return list
        .map((c, j) => (j > 0 && list[0].startsWith('卷') && c.startsWith('卷') ? c.slice(1) : c))
        .join('、');
    }

    // Plain-text full citation string used for hover tooltip when >2 works exist.
    _milestoneSourceText(groups) {
      if (!Array.isArray(groups) || !groups.length) return '';
      return groups
        .map(([title, chapters], i) => `${i ? '' : '据'}《${title}》${this._formatMilestoneChapters(chapters)}`)
        .join(' ');
    }

    // "据《资治通鉴》卷81 《晋书》卷26、43" (at most 2 works, " 等" when more exist).
    // Each work is one unbreakable unit; the line wraps only between works (css/style.css).
    _milestoneSourceHtml(groups) {
      if (!Array.isArray(groups) || !groups.length) return '';
      const shown = groups.slice(0, 2);
      const hasMore = groups.length > 2;
      const parts = shown.map(([title, chapters], i) => {
        const ch = this._formatMilestoneChapters(chapters);
        const tail = hasMore && i === shown.length - 1 ? ' 等' : '';
        return `<span class="ev-src-work">${i ? '' : '据'}《${escHtml(title)}》${escHtml(ch)}${tail}</span>`;
      });
      return parts.join(' ');
    }

    // Source line under the highlighted milestone; Chinese locales only.
    _syncMilestoneSource(dynasty) {
      const listEl = this._id('milestone-list');
      if (!listEl || typeof listEl.querySelectorAll !== 'function') return;
      listEl.querySelectorAll('.ev-src').forEach((n) => n.remove());
      if (this.locale === 'en' || this.activePolity || !dynasty) return;
      const idx = this._activeMilestoneIndex(dynasty);
      const m = (dynasty.milestones || [])[idx];
      const li = listEl.children[idx];
      if (!m || !li) return;
      const data = typeof window !== 'undefined' ? window.ATLAS_MILESTONE_SOURCES : null;
      if (!data) {
        this._ensureMilestoneSources().then((loaded) => {
          if (loaded) this._syncMilestoneSource(this.dynasties[this.dynastyIdx]);
        });
        return;
      }
      const groups = data[`${dynasty.key}:${m.year}`];
      const html = this._milestoneSourceHtml(groups);
      if (!html) return;
      const line = document.createElement('div');
      line.className = 'ev-src';
      line.innerHTML = html;
      if (Array.isArray(groups) && groups.length > 2) {
        line.title = this._milestoneSourceText(groups);
      }
      li.appendChild(line);
      if (this.locale === 'zh-tw') this._applyZhHantDom(line);
    }

    // ---------------- Scrubber / Timeline ----------------
    _findDynastyIndex(y) {
      for (let i = this.dynasties.length - 1; i >= 0; i--) {
        if (y >= this.dynasties[i].fromYear) return i;
      }
      return 0;
    }

    // Each dynasty gets a scrubber band proportional to its span, floored at 60 years.
    _initTimelineBands() {
      const minSpan = 60;
      // An embed restricted to [from, to] shows only that window, linearly, so a 50-year range is
      // as easy to scrub as the full 2,400 years; otherwise short dynasties get a minimum width.
      const clip = this._bandClip;
      this.bandWeights = this.dynasties.map((d) =>
        clip
          ? Math.max(0, Math.min(clip[1], d.toYear) - Math.max(clip[0], d.fromYear))
          : Math.max(d.toYear - d.fromYear, minSpan)
      );
      this.totalBandWeight = this.bandWeights.reduce((acc, w) => acc + w, 0) || 1;
      this.bandOffsets = [];
      this.bandWeights.reduce((acc, w, i) => {
        this.bandOffsets[i] = acc / this.totalBandWeight;
        return acc + w;
      }, 0);
    }

    // [lo, hi] years of a dynasty's band, clipped to the embed window when there is one.
    _bandYearSpan(d) {
      const clip = this._bandClip;
      return clip ? [Math.max(clip[0], d.fromYear), Math.min(clip[1], d.toYear)] : [d.fromYear, d.toYear];
    }

    _yearToProgress(y) {
      const idx = this._findDynastyIndex(y);
      const d = this.dynasties[idx];
      const [lo, hi] = this._bandYearSpan(d);
      const span = Math.max(1, hi - lo);
      const local = Math.max(0, Math.min(1, (y - lo) / span));
      return (
        this.bandOffsets[idx] +
        local * (this.bandWeights[idx] / this.totalBandWeight)
      );
    }

    _progressToYear(frac) {
      const clamped = Math.max(0, Math.min(0.999999, frac));
      let idx = this.dynasties.length - 1;
      while (idx > 0 && this.bandOffsets[idx] > clamped) idx--;
      const d = this.dynasties[idx];
      const [lo, hi] = this._bandYearSpan(d);
      const weightFrac = this.bandWeights[idx] / this.totalBandWeight;
      if (!weightFrac) return lo;
      const local = (clamped - this.bandOffsets[idx]) / weightFrac;
      return Math.round(lo + local * (hi - lo));
    }

    _bindScrubberDrag(track) {
      let scrubbing = false, rect = null, pendingX = null, rafId = null, activeId = null, hold = null, panRaf = null, panDir = 0;
      let mousePan = false, panX = 0, edgeClick = null;
      const pid = (e) => (e && e.pointerId !== undefined ? e.pointerId : activeId !== null ? activeId : 'p');
      const stopRaf = () => { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } pendingX = null; };
      const stopPan = () => { panDir = 0; if (panRaf !== null) { cancelAnimationFrame(panRaf); panRaf = null; } };
      const clearHold = () => { if (hold && hold.t) clearTimeout(hold.t); stopPan(); const h = hold; hold = null; return h; };
      const vpRect = () => { const v = this._id('scrubber-viewport'); return (v && v.getBoundingClientRect && v.getBoundingClientRect()) || track.getBoundingClientRect(); };
      const movedFromClick = (e) => Math.hypot(e.clientX - edgeClick.x, e.clientY - edgeClick.y) > 4;
      const scrubAt = (cx, skip = true, revealScrubber = !edgeClick) => {
        const r = mousePan || (hold && hold.z) || !(rect && rect.width) ? track.getBoundingClientRect() : rect;
        if (!r || !r.width) return;
        let y = Math.max(this.minYear, Math.min(this.maxYear, this._progressToYear((cx - r.left) / r.width)));
        if (y === 0) y = this.year < 0 ? 1 : -1;
        if (!skip || y !== this.year) this.jumpToYear(y, { revealScrubber });
      };
      const panStep = () => {
        panRaf = null;
        const v = this._scrubberView;
        if (!panDir || !scrubbing || this.challenge || !v) return;
        const d = (v.end - v.start) * 0.012 * panDir;
        this._setScrubberView(v.start + d, v.end + d);
        scrubAt(panX);
        if (Math.abs(this._scrubberView.start - v.start) < 1e-9) { panDir = 0; return; }
        panRaf = requestAnimationFrame(panStep);
      };
      track.addEventListener('touchstart', (e) => { if (e.cancelable !== false) e.preventDefault(); }, { passive: false });
      track.addEventListener('contextmenu', (e) => { e.preventDefault(); });
      track.addEventListener('selectstart', (e) => { e.preventDefault(); });
      track.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (this.challenge || (activeId !== null && pid(e) !== activeId)) return;
        activeId = pid(e);
        this._recordGestureClick();
        this.stopAutoplay();
        this._clearQuickSearchInput();
        stopRaf();
        clearHold();
        scrubbing = this._scrubberPointerDown = true;
        const view = this._scrubberView;
        mousePan = e.pointerType === 'mouse' && e.button === 0 && view && view.end - view.start < 1;
        const direction = mousePan ? scrubberEdgeDirection(e.clientX, vpRect()) : 0;
        edgeClick = direction ? { x: e.clientX, y: e.clientY } : null;
        rect = track.getBoundingClientRect();
        try { track.setPointerCapture && track.setPointerCapture(e.pointerId); } catch (_) {}
        scrubAt(e.clientX, false);
        if (e.pointerType === 'touch' && !this.embed && this._scrubberView && this._setScrubberView) {
          hold = {
            x: e.clientX, x0: e.clientX, prev: { ...this._scrubberView }, z: false,
            t: setTimeout(() => {
              if (!hold || !scrubbing || !this._scrubberView) return;
              hold.t = null;
              const r = vpRect(), { start, end } = this._scrubberView, span = end - start;
              const p = Math.max(0, Math.min(1, (hold.x - r.left) / Math.max(1, r.width))), ns = Math.max(1 / 16, span / 8), st = start + p * (span - ns);
              hold.z = true;
              this._setScrubberView(st, st + ns);
            }, 350),
          };
        }
      });
      track.addEventListener('pointermove', (e) => {
        if (!scrubbing || pid(e) !== activeId) return;
        if (edgeClick && !movedFromClick(e)) return;
        edgeClick = null;
        if (hold) {
          hold.x = e.clientX;
          if (!hold.z && Math.abs(e.clientX - hold.x0) > 8) clearHold();
        }
        if (!this.isScrubbing) {
          this.isScrubbing = true;
          if (this.svg && this.svg.classList) this.svg.classList.add('is-scrubbing');
          if (this.grpGhostDiff) this.grpGhostDiff.innerHTML = '';
        }
        pendingX = e.clientX;
        if (mousePan || (hold && hold.z)) {
          const r = vpRect(), right = r.left + r.width;
          if (mousePan) pendingX = Math.max(r.left, Math.min(right, pendingX));
          panX = pendingX;
          panDir = scrubberEdgeDirection(panX, r, mousePan ? 48 : 24);
          if (!panDir) stopPan();
          else if (panRaf === null) panRaf = requestAnimationFrame(panStep);
        }
        if (rafId === null) rafId = requestAnimationFrame(() => { rafId = null; if (scrubbing && pendingX !== null) { const x = pendingX; pendingX = null; scrubAt(x); } });
      });
      const end = (e, cancel) => {
        if (activeId === null || pid(e) !== activeId) return;
        activeId = null;
        edgeClick = null;
        const h = clearHold();
        if (!cancel && !scrubbing) return;
        const x = cancel ? null : pendingX, dragged = Boolean(this.isScrubbing);
        stopRaf(); scrubbing = this._scrubberPointerDown = this.isScrubbing = false; rect = null;
        if (this.svg && this.svg.classList) this.svg.classList.remove('is-scrubbing');
        const yearBeforeFlush = this.year;
        // A year rounded just outside the viewport must not recenter a mouse pan on release.
        if (x !== null) scrubAt(x, true, !mousePan);
        if (h && h.z) this._setScrubberView(h.prev.start, h.prev.end);
        if (!cancel && !mousePan) this._revealScrubberYear();
        mousePan = false;
        if (dragged && !this.activePerson && this.dynasties && this.dynasties[this.dynastyIdx]) this._syncAutoMilestoneBalloon(this.dynasties[this.dynastyIdx]);
        const genCard = this._id('genealogy-card');
        if (dragged && this.year === yearBeforeFlush && this.activeTrace && genCard && !genCard.classList.contains('is-hidden')) {
          this._openGenealogy(this.activeTrace[0], this.activeTrace[1], null, { fromYearSync: true });
        }
        if (h && h.z) this._syncScrubberUi();
      };
      track.addEventListener('pointerup', (e) => end(e, false));
      track.addEventListener('pointercancel', (e) => end(e, true));
      track.addEventListener('lostpointercapture', (e) => end(e, true));
    }

    _bindScrubberNavigator() {
      if (this.embed) return;
      const railWrap = this._id('scrubber-rail-wrap'), viewport = this._id('scrubber-viewport'), content = this._id('scrubber-content');
      const track = this._id('scrubber-track');
      if (!railWrap || !viewport || !content || !track) return;
      this._scrubberView = { start: 0, end: 1 };
      let hoverPoint = null, hintTarget = null;
      const baseTitle = (target) => {
        const label = target === track ? '' : target.getAttribute('aria-label');
        return label ? `${label} · ${this._scrubberMouseHint()}` : this._scrubberMouseHint();
      };
      const syncEdgeHint = (target) => {
        let next = null;
        if (hoverPoint && target && track.contains(target) && !this.challenge && viewport.classList.contains('is-zoomed')) {
          const rect = viewport.getBoundingClientRect(), x = hoverPoint.clientX;
          if (x >= rect.left && x <= rect.left + rect.width && scrubberEdgeDirection(x, rect)) {
            next = target.closest('.band-cell') || track;
          }
        }
        if (hintTarget && hintTarget !== next) hintTarget.title = baseTitle(hintTarget);
        hintTarget = next;
        if (next) {
          const suffix = this.locale === 'en' ? ' · Drag to edges to scroll' : this._zh('，拖至边缘滚动');
          const title = `${baseTitle(next)}${suffix}`;
          if (next.title !== title) next.title = title;
        }
      };
      const updateHover = (e) => {
        if (e.pointerType !== 'mouse') return;
        hoverPoint = { clientX: e.clientX, clientY: e.clientY };
        syncEdgeHint(e.target);
      };
      const refreshHover = () => {
        const target = hoverPoint && typeof document !== 'undefined' && typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(hoverPoint.clientX, hoverPoint.clientY)
          : null;
        syncEdgeHint(target);
      };
      viewport.addEventListener('pointerover', updateHover);
      viewport.addEventListener('pointermove', updateHover);
      viewport.addEventListener('pointerleave', () => { hoverPoint = null; syncEdgeHint(null); });
      railWrap.addEventListener('dblclick', () => {
        if (this.challenge) return;
        this._setScrubberView(0, 1);
        syncEdgeHint(null);
      });
      viewport.addEventListener('scroll', () => {
        if (!content.clientWidth) return;
        const span = this._scrubberView.end - this._scrubberView.start, start = Math.max(0, Math.min(1 - span, viewport.scrollLeft / content.clientWidth));
        this._scrubberView = { start, end: start + span };
        this._syncZoomTicks();
        this._positionScrubberBubble(this._yearToProgress(this.year));
        refreshHover();
      });
      railWrap.addEventListener('wheel', (e) => {
        if (this.challenge || this._scrubberPointerDown || e.ctrlKey || e.metaKey) return;
        const dm = e.deltaMode;
        if (!Number.isFinite(e.deltaY) || !e.deltaY || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
        if (e.shiftKey) {
          if (!viewport.classList.contains('is-zoomed') || e.deltaX) return;
          e.preventDefault();
          viewport.scrollLeft += e.deltaY * (dm === 1 ? 16 : dm === 2 ? viewport.clientWidth : 1);
          return;
        }
        const rect = viewport.getBoundingClientRect();
        if (!rect.width) return;
        e.preventDefault();
        const { start, end } = this._scrubberView, span = end - start;
        const nextSpan = Math.max(1 / 16, Math.min(1, span * Math.exp(Math.max(-220, Math.min(220, e.deltaY * (dm === 1 ? 18 : dm === 2 ? 240 : 1))) * 0.002)));
        if (Math.abs(nextSpan - span) < 1e-6) return;
        const p = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), nextStart = start + p * (span - nextSpan);
        if (this.playing || this.personTimer) this.stopAutoplay();
        this._setScrubberView(nextStart, nextStart + nextSpan);
        refreshHover();
      }, { passive: false });
    }

    _syncZoomTicks() {
      const t = this._id('scrubber-ticks');
      if (!t || !t.appendChild) return;
      if (t.querySelectorAll) t.querySelectorAll('.is-zoom-tick').forEach((n) => n.remove());
      else if (Array.isArray(t.children)) t.children = t.children.filter((c) => !String(c.className || '').includes('is-zoom-tick') && !(c.classList && c.classList.contains('is-zoom-tick')));
      const v = this._scrubberView;
      if (!v || v.end - v.start >= 0.75 || typeof document === 'undefined' || !document.createElement) return;
      const y0 = this._progressToYear(v.start), y1 = v.end >= 1 ? this.maxYear : this._progressToYear(v.end), dy = Math.max(1, y1 - y0);
      const step = dy <= 45 ? 5 : dy <= 95 ? 10 : dy <= 210 ? 20 : dy <= 450 ? 50 : 100;
      const bds = [...this.dynasties.map((d) => this._bandYearSpan(d)[0]), this.maxYear], gapY = Math.max(2, step * 0.28), rects = [];
      const rect = (el) => el.getBoundingClientRect && el.getBoundingClientRect();
      for (const c of t.children || []) {
        if (!(c.classList && c.classList.contains('is-hidden-tick'))) {
          const r = rect(c);
          if (r && r.width > 0) rects.push([r.left, r.right]);
        }
      }
      for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
        if (!y || y < this.minYear || y > this.maxYear || bds.some((b) => Math.abs(y - b) < gapY)) continue;
        const s = document.createElement('span');
        s.className = 'is-zoom-tick';
        s.style.left = `${(this._yearToProgress(y) * 100).toFixed(3)}%`;
        s.textContent = y <= 0 ? (this.locale === 'en' ? `${-y} BCE` : `前${-y}`) : `${y}`;
        t.appendChild(s);
        const r = rect(s);
        if (r && r.width > 0) {
          if (rects.some(([l, ri]) => r.left < ri + 6 && r.right + 6 > l)) s.classList.add('is-hidden-tick');
          else rects.push([r.left, r.right]);
        }
      }
    }

    _setScrubberView(start, end) {
      // Use the existing dynasty-weighted progress scale for both the rail and edge handles.
      const span = Math.max(1 / 16, Math.min(1, end - start));
      start = Math.max(0, Math.min(1 - span, start));
      const oldSpan = this._scrubberView ? this._scrubberView.end - this._scrubberView.start : 1;
      this._scrubberView = { start, end: start + span };
      const viewport = this._id('scrubber-viewport');
      const content = this._id('scrubber-content');
      if (!viewport || !content) return;
      viewport.classList.toggle('is-zoomed', span < 1);
      content.style.width = span < 1 ? `${100 / span}%` : '';
      viewport.scrollLeft = start * content.clientWidth;
      if (Math.abs(span - oldSpan) > 0.000001) this._fitBandLabels();
      this._syncZoomTicks();
      this._positionScrubberBubble(this._yearToProgress(this.year));
    }

    _revealScrubberYear() {
      if (!this._scrubberView || this.isScrubbing) return;
      const { start, end } = this._scrubberView;
      const progress = this._yearToProgress(this.year);
      if (progress < start || progress > end) {
        const span = end - start;
        this._setScrubberView(progress - span / 2, progress + span / 2);
      }
    }

    _buildScrubberBands(opts = null) {
      const bands = this._id('dynasty-bands');
      const ticks = this._id('scrubber-ticks');
      bands.innerHTML = '';
      ticks.innerHTML = '';
      this.dynasties.forEach((d, idx) => {
        const cell = document.createElement('div');
        cell.className = 'band-cell';
        cell.style.flex = `${this.bandWeights[idx]} 1 0`;
        // Dynasties outside an embed's [from, to] window take no room on its timeline.
        if (!this.bandWeights[idx]) cell.style.display = 'none';
        cell.style.background = d.tint;
        cell.dataset.dynastyIdx = idx;
        cell.setAttribute('role', 'button');
        cell.tabIndex = 0;
        cell.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            if (this.challenge) return;
            this.stopAutoplay();
            this.jumpToYear(d.focusYear !== undefined ? d.focusYear : d.fromYear);
          }
        });

        const lbl = document.createElement('span');
        lbl.className = 'band-label';
        cell.appendChild(lbl);

        const [bandLo, bandHi] = this._bandYearSpan(d);
        const span = Math.max(1, bandHi - bandLo);
        const milestoneYears = new Set(
          (d.milestones || []).map((m) => this._clampYearToDynasty(d, m.year))
        );
        if (Array.isArray(d.phases) && d.phases.length > 1) {
          for (let i = 0; i < d.phases.length - 1; i++) {
            const u = d.phases[i].until;
            if (u > bandLo && u < bandHi) {
              const pt = document.createElement('i');
              pt.className = milestoneYears.has(u)
                ? 'band-phase-tick'
                : 'band-phase-tick is-silent-phase';
              pt.style.left = `${(((u - bandLo) / span) * 100).toFixed(2)}%`;
              cell.appendChild(pt);
            }
          }
        }
        const seenEvPct = new Set();
        for (const m of d.milestones || []) {
          const my = this._clampYearToDynasty(d, m.year);
          if (my < bandLo || my > bandHi) continue;
          const pct = Math.max(3, Math.min(97, Math.round(((my - bandLo) / span) * 100)));
          if (seenEvPct.has(pct)) continue;
          seenEvPct.add(pct);
          const dot = document.createElement('i');
          dot.className = 'band-ev-dot';
          dot.style.left = `${pct}%`;
          cell.appendChild(dot);
        }

        bands.appendChild(cell);

        const tick = document.createElement('span');
        tick.style.left = `${(this.bandOffsets[idx] * 100).toFixed(3)}%`;
        if (!this.bandWeights[idx]) tick.style.display = 'none';
        ticks.appendChild(tick);
      });
      const endTick = document.createElement('span');
      endTick.id = 'tick-present';
      endTick.style.left = '100%';
      endTick.textContent = this.uiStr('tick_now', '今');
      ticks.appendChild(endTick);
      const dock = this._id('scrubber-dock');
      if (dock) dock.classList.toggle('is-milestones-hidden', this._isMilestonesHidden());
      this._lastActiveBandIdx = -1;
      this._scrubberRailWidth = 0;
      if (!(opts && opts.skipRefreshLabels)) {
        this._refreshBandLabels();
      }
      let lastResizeWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
      window.addEventListener('resize', () => {
        const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
        if (Math.abs(vw - lastResizeWidth) <= 2) return;
        lastResizeWidth = vw;
        this._scrubberRailWidth = 0;
        if (this._scrubberView) this._setScrubberView(this._scrubberView.start, this._scrubberView.end);
        this._fitBandLabels();
        this._updateScaleBar();
        this._syncScrubberUi();
      });
    }

    _scrubberMouseHint() {
      return this.locale === 'en'
        ? 'Mouse wheel to zoom, double-click to reset'
        : this._zh('滚轮缩放，双击复原');
    }

    _refreshBandLabels() {
      const cells = this._id('dynasty-bands').children;
      const tickNodes = this._id('scrubber-ticks').children;
      const mouseHint = this.embed ? '' : this._scrubberMouseHint();
      this.dynasties.forEach((d, idx) => {
        const cell = cells[idx];
        if (cell) {
          const lbl = cell.querySelector('.band-label') || cell;
          lbl.textContent = this.dynastyBadge(d);
          const fullLabel =
            this.locale === 'en'
              ? `${this.dynastyName(d)} (${this.formatSpan(d)})`
              : `${this.dynastyName(d)}（${this.formatSpan(d)}）`;
          cell.title = mouseHint ? `${fullLabel} · ${mouseHint}` : fullLabel;
          cell.setAttribute('aria-label', fullLabel);
        }
        const tk = tickNodes[idx];
        if (tk) {
          const y = this._bandYearSpan(d)[0];
          tk.textContent = y <= 0 ? (this.locale === 'en' ? `${-y} BCE` : `前${-y}`) : `${y}`;
        }
      });
      const endTick = this._id('tick-present');
      if (endTick) {
        // A clipped embed timeline ends at its `to` year, not at the present day.
        const end = this._bandClip ? this._bandClip[1] : null;
        endTick.textContent =
          end === null
            ? this.uiStr('tick_now', '今')
            : end <= 0
              ? this.locale === 'en'
                ? `${-end} BCE`
                : `前${-end}`
              : `${end}`;
      }
      this._fitBandLabels();
      this._syncZoomTicks();
    }

    _fitBandLabels() {
      const cells = this._id('dynasty-bands').children;
      const tickNodes = this._id('scrubber-ticks').children;
      const endTick = this._id('tick-present');
      const count = cells.length;

      // 1. Batch reset only cells that currently carry compact/narrow state.
      const lbls = new Array(count);
      for (let i = 0; i < count; i++) {
        const cell = cells[i];
        if (cell.classList.contains('is-narrow') || cell.classList.contains('is-compact')) {
          cell.classList.remove('is-narrow', 'is-compact');
        }
        lbls[i] = cell.querySelector('.band-label');
      }

      // 2. Batch read all regular widths and tick rects in one layout pass.
      const maxRight = endTick ? endTick.getBoundingClientRect().left - 4 : Infinity;
      const clientW = new Array(count);
      const compactCandidates = [];
      const narrowNoLbl = [];
      for (let i = 0; i < count; i++) {
        const cell = cells[i];
        const cw = cell.clientWidth;
        clientW[i] = cw;
        const lbl = lbls[i];
        if (lbl) {
          if (lbl.scrollWidth > cw - 2) compactCandidates.push(i);
        } else if (cell.scrollWidth > cw + 1) {
          narrowNoLbl.push(i);
        }
      }
      const tickCount = Math.min(count, tickNodes.length);
      const tickRects = new Array(tickCount);
      for (let i = 0; i < tickCount; i++) {
        const tk = tickNodes[i];
        tickRects[i] = tk ? tk.getBoundingClientRect() : null;
      }

      // 3. Batch test compact candidates in at most one additional layout pass, then write all classes.
      if (compactCandidates.length) {
        for (let k = 0; k < compactCandidates.length; k++) {
          cells[compactCandidates[k]].classList.add('is-compact');
        }
        const stillOverflow = [];
        for (let k = 0; k < compactCandidates.length; k++) {
          const i = compactCandidates[k];
          if (lbls[i].scrollWidth > clientW[i] - 2) stillOverflow.push(i);
        }
        for (let k = 0; k < stillOverflow.length; k++) {
          const cell = cells[stillOverflow[k]];
          cell.classList.remove('is-compact');
          cell.classList.add('is-narrow');
        }
      }
      for (let k = 0; k < narrowNoLbl.length; k++) {
        cells[narrowNoLbl[k]].classList.add('is-narrow');
      }
      let lastRight = -Infinity;
      for (let i = 0; i < tickCount; i++) {
        const rect = tickRects[i];
        if (rect) {
          const hide = rect.left < lastRight + 6 || rect.right > maxRight;
          tickNodes[i].classList.toggle('is-hidden-tick', hide);
          if (!hide) lastRight = rect.right;
        }
      }
    }

    _positionScrubberBubble(progress) {
      const viewport = this._id('scrubber-viewport');
      const bubble = this._id('scrubber-Bubble');
      const bubbleText = this._id('bubble-text');
      if (!viewport || !bubble || !bubbleText) return;
      const railW = viewport.clientWidth || this._scrubberRailWidth || 300;
      this._scrubberRailWidth = railW;
      const view = this._scrubberView || { start: 0, end: 1 };
      const span = Math.max(1e-6, view.end - view.start);
      const handleX = ((progress - view.start) / span) * railW;
      bubble.style.visibility = '';
      const bW = bubble.offsetWidth || Math.max(84, Math.round(this._estimateLocalTextWidth(bubbleText.textContent, 12, 0) + 20));
      const maxLeft = Math.max(0, railW - bW);
      const leftPx = Math.max(0, Math.min(maxLeft, handleX - bW * 0.5));
      bubble.style.left = '0px';
      bubble.style.transform = `translateX(${leftPx.toFixed(1)}px)`;
      const arrowX = Math.max(8, Math.min(bW - 8, handleX - leftPx));
      bubble.style.setProperty('--arrow-left', `${arrowX.toFixed(1)}px`);
    }

    _syncScrubberUi() {
      const pct = this._yearToProgress(this.year) * 100;
      const d = this.dynasties[this.dynastyIdx];
      const bubble = this._id('scrubber-Bubble');
      const bubbleText = this._id('bubble-text');
      if (bubble && bubbleText) {
        const refEraLabel = this.formatEraLabel(this.year, d);
        const eraLabel = this._currentTimelineEraLabel(d);
        const eraText = `${this.formatYear(this.year)} · ${eraLabel}`;
        bubbleText.textContent = eraText;
        if (this.year >= 1368 && this.year < 1912 && eraLabel === refEraLabel) {
          const sp = this._resolveEraSpan(this.year, d);
          const templeZh = sp && sp[3];
          bubble.title =
            this.locale === 'en' || !templeZh ? eraText : `${eraText}（${this._zh(templeZh)}）`;
        } else {
          bubble.title = eraText;
        }
        this._positionScrubberBubble(pct / 100);
      }

      const motion = this._id('scrubber-motion');
      if (motion) {
        // The wrapper spans the rail, so percentage transforms use the same
        // reference width as the previous absolute-positioned thumb.
        motion.style.transform = `translateX(${pct}%)`;
      } else {
        const handle = this._id('scrubber-handle');
        if (handle) handle.style.left = `${pct}%`;
      }

      const track = this._id('scrubber-track');
      if (track) track.setAttribute('aria-valuenow', String(this.year));
      const inpYear = this._id('inp-year');
      if (inpYear) inpYear.value = this.year === 0 ? 1 : this.year;
      if (this.embed) this._syncEmbedBadge();
      if (this._lastActiveBandIdx !== this.dynastyIdx) {
        const bandsEl = this._id('dynasty-bands');
        if (bandsEl) {
          Array.from(bandsEl.children).forEach((el, idx) =>
            el.classList.toggle('is-active', idx === this.dynastyIdx)
          );
          this._lastActiveBandIdx = this.dynastyIdx;
        }
      }
    }

    _mobYearDom() {
      return [this._id('scrubber-dock'), this._id('mobile-year-editor'), this._id('inp-mobile-year')];
    }

    _syncMobileYearEditorLocale() {
      const en = this.locale === 'en', era = this._id('act-mobile-era'), u = this._id('txt-mobile-year-suffix'), go = this._id('act-mobile-year-go');
      if (era) era.textContent = en ? (this._mobileYearBce ? 'BCE' : 'CE') : this._mobileYearBce ? '公元前' : '公元';
      if (u) u.style.display = en ? 'none' : '';
      if (go) go.textContent = en ? 'Go' : this._zh('跳转');
    }

    _openMobileYearEditor() {
      const [dock, form, inp] = this._mobYearDom();
      if (this.challenge || this.embed || !dock || !form || !inp) return false;
      if (!this._mobYBound) {
        this._mobYBound = true;
        form.addEventListener('click', (e) => {
          const id = e.target && e.target.id;
          if (id === 'act-mobile-era') { this._mobileYearBce = !this._mobileYearBce; this._syncMobileYearEditorLocale(); }
          else if (id === 'act-mobile-year-close') this._closeMobileYearEditor();
        });
        form.addEventListener('submit', (e) => { e.preventDefault(); this._commitMobileYearEditor(); });
        if (typeof document !== 'undefined' && document.addEventListener) {
          document.addEventListener('pointerdown', (e) => {
            if (dock.classList.contains('is-mobile-year-editing') && !(e.target && e.target.closest && e.target.closest('#mobile-year-editor, #scrubber-Bubble'))) this._closeMobileYearEditor();
          });
        }
      }
      this.stopAutoplay();
      const y = this.year || 1;
      this._mobileYearBce = y < 0;
      this._syncMobileYearEditorLocale();
      inp.value = String(Math.abs(y));
      dock.classList.add('is-mobile-year-editing');
      form.classList.remove('is-hidden');
      inp.focus && inp.focus();
      inp.select && inp.select();
      return true;
    }

    _closeMobileYearEditor() {
      const [dock, form, inp] = this._mobYearDom();
      const open = Boolean(dock && dock.classList.contains('is-mobile-year-editing'));
      if (dock) dock.classList.remove('is-mobile-year-editing');
      if (form) form.classList.add('is-hidden');
      if (inp && inp.blur) inp.blur();
      return open;
    }

    _commitMobileYearEditor() {
      const inp = this._id('inp-mobile-year');
      if (!inp) return false;
      const raw = String(inp.value || '').trim(), n = Number(raw.replace(/[^0-9]/g, ''));
      if (n > 0 && !this.challenge) { this.stopAutoplay(); this.jumpToYear(raw.startsWith('-') || this._mobileYearBce ? -n : n); }
      return this._closeMobileYearEditor() || true;
    }

    _clearQuickSearchInput() {
      if (this._personCompare) this._endPersonCompare();
      this._cancelSearchInputTimer();
      const searchInp = this._id('inp-map-search');
      if (searchInp) {
        if (searchInp.value) searchInp.value = '';
        if (typeof document !== 'undefined' && document.activeElement === searchInp) {
          searchInp.blur();
        }
        searchInp.placeholder = this._searchPlaceholder(false);
      }
      const listEl = this._id('map-search-results');
      if (listEl) listEl.classList.add('is-hidden');
      const boxEl = this._id('map-search-box');
      if (boxEl) boxEl.classList.remove('is-expanded');
      if (this._syncMobileSearchUi) this._syncMobileSearchUi(false);
      if (this._syncSearchClearBtn) this._syncSearchClearBtn();
    }

    jumpToYear(targetYear, { revealScrubber = true } = {}) {
      if (!Number.isFinite(targetYear)) return;
      let y = Math.max(this.minYear, Math.min(this.maxYear, Math.round(targetYear)));
      if (y === 0) y = this.year < 0 ? 1 : -1;
      const prevIdx = this.dynastyIdx;
      this.year = y;
      this._scheduleUrlSync();
      this.dynastyIdx = this._findDynastyIndex(y);
      const cur = this.dynasties[this.dynastyIdx];
      const nextSnapKey = this._resolveSnapKey(cur, y);
      const polityExpired = Boolean(this.activePolity && !this._polityInRange(this.activePolity, y));
      if (polityExpired) {
        this.activePolity = null;
        this._resetPolityPaneChrome();
        this._lastLegendKey = null;
        this._setPolityFocus(null);
      }

      this._runWithDeferredTypography(() => {
        if (prevIdx !== this.dynastyIdx || !this.grpSettlements.firstChild) {
          if (prevIdx !== this.dynastyIdx) {
            this._clearQuickSearchInput();
          }
          const prevSnap = this.lastRenderedSnap;
          this._renderDynasty(cur, prevSnap);
          this._renderChroniclePane(cur);
        } else {
          if (nextSnapKey !== this.activeSnapKey) {
            const prevSnap = this.lastRenderedSnap;
            this.activeSnapKey = nextSnapKey;
            this._markAwaitingSnapshot(nextSnapKey);
            this._withSnapshot(nextSnapKey, (snap, fromAsync) => {
              if (
                this.dynasties[this.dynastyIdx] !== cur ||
                this._resolveSnapKey(cur, this.year) !== nextSnapKey
              ) {
                return;
              }
              this._renderPolitiesAndPrefectures(cur, snap);
              if (fromAsync) {
                if (!this.activePerson && !this.isScrubbing) {
                  this._syncAutoMilestoneBalloon(cur);
                }
                this._syncScrubberUi();
              }
              if (!this.playing && !this.isScrubbing && !this.activePerson && prevSnap) {
                this._renderGhostDiff(prevSnap, 'fade');
              }
            });
          } else if (this.lastRenderedSnap) {
            this._renderLegendBox(this.lastRenderedSnap);
          }
          if (this._settlementMask(cur, y) !== this.activeSettlementMask) {
            this._renderSettlements(cur);
          }
          if (polityExpired) {
            this._renderChroniclePane(cur);
          }
          this._highlightCurrentMilestone(cur);
          this._updateMilestoneStates(cur);
        }
        if (this._hydroMask(y) !== this.activeHydroMask) {
          this._buildTerrainRivers();
        }
        this._renderCorridors();
        if (
          this.activePerson &&
          !this._inPersonSync &&
          prevIdx !== this.dynastyIdx &&
          typeof this._renderPersonPinsOverlay === 'function'
        ) {
          this._renderPersonPinsOverlay();
        }
      });

      // Auto callouts are kept or replaced by _syncAutoMilestoneBalloon below.
      const am = this.activeMilestone;
      if (am && (am.isAuto ? (this.activePerson || this.isScrubbing) : am.year !== y)) {
        this.closeMilestoneBalloon();
      }
      if (!this.activePerson && !this.isScrubbing) {
        this._syncAutoMilestoneBalloon(cur);
      }
      if (revealScrubber) this._revealScrubberYear();
      this._syncScrubberUi();
      const preserveScroll = Boolean(this._preserveGenealogyScrollOnce);
      this._preserveGenealogyScrollOnce = false;
      const genCard = this._id('genealogy-card');
      if (!this.isScrubbing && this.activeTrace && genCard && !genCard.classList.contains('is-hidden')) {
        this._openGenealogy(this.activeTrace[0], this.activeTrace[1], null, {
          fromYearSync: true,
          preserveScroll,
        });
      }
      if (
        this.narrating &&
        (this.playing || this.personTimer) &&
        !this.isScrubbing &&
        typeof this.speakCurrentState === 'function'
      ) {
        this.speakCurrentState();
      }
    }

    _ensureCoordInView(coord) {
      if (!coord || !this.projector || typeof this._animateCameraTo !== 'function') return false;
      const cam = this._cameraTarget || this.camera;
      const [sx, sy] = this.projector.toScreen(coord[0], coord[1]);
      const outX = sx < cam.x + cam.w * 0.14 || sx > cam.x + cam.w * 0.86;
      const outY = sy < cam.y + cam.h * 0.16 || sy > cam.y + cam.h * 0.84;
      if (outX || outY) {
        this._animateCameraTo({
          x: Math.max(-180, Math.min(1000 - cam.w + 140, sx - cam.w * 0.5)),
          y: Math.max(-150, Math.min(700 - cam.h + 120, sy - cam.h * 0.45)),
          w: cam.w,
          h: cam.h,
        });
        return true;
      }
      return false;
    }

    _isMilestonesHidden() {
      const chk = typeof this._id === 'function' ? this._id('chk-milestones') : null;
      if (chk && typeof chk.checked === 'boolean') return !chk.checked;
      return Boolean(
        this.grpMilestones &&
          this.grpMilestones.classList &&
          this.grpMilestones.classList.contains('is-hidden')
      );
    }

    _territoryStepYears() {
      if (!this._territoryChangeYears) {
        const yrs = new Set();
        for (const d of this.dynasties) {
          yrs.add(d.fromYear);
          if (Array.isArray(d.phases)) {
            for (let i = 0; i < d.phases.length - 1; i++) {
              const u = d.phases[i].until;
              if (u > d.fromYear && u < d.toYear) yrs.add(u);
            }
          }
        }
        this._territoryChangeYears = Array.from(yrs).sort((a, b) => a - b);
      }
      return this._territoryChangeYears;
    }

    _syncStepNavTooltips() {
      const territoryOnly = this._isMilestonesHidden();
      const isEn = this.locale === 'en';
      const stepPrevBtn = typeof this._id === 'function' ? this._id('act-step-prev') : null;
      if (stepPrevBtn) {
        stepPrevBtn.title = territoryOnly
          ? isEn
            ? 'Previous territory change (←) · Shift+← -10 yrs'
            : this._zh('上一疆域变化节点（←）· Shift+← 退十年')
          : isEn
            ? 'Previous historical stage / event node (←) · Shift+← -10 yrs'
            : this._zh('上一历史阶段 / 事件节点（←）· Shift+← 退十年');
        stepPrevBtn.setAttribute(
          'aria-label',
          territoryOnly
            ? isEn ? 'Previous territory change' : this._zh('上一疆域变化节点')
            : isEn ? 'Previous historical node' : this._zh('上一历史节点')
        );
      }
      const stepNextBtn = typeof this._id === 'function' ? this._id('act-step-next') : null;
      if (stepNextBtn) {
        stepNextBtn.title = territoryOnly
          ? isEn
            ? 'Next territory change (→) · Shift+→ +10 yrs'
            : this._zh('下一疆域变化节点（→）· Shift+→ 进十年')
          : isEn
            ? 'Next historical stage / event node (→) · Shift+→ +10 yrs'
            : this._zh('下一历史阶段 / 事件节点（→）· Shift+→ 进十年');
        stepNextBtn.setAttribute(
          'aria-label',
          territoryOnly
            ? isEn ? 'Next territory change' : this._zh('下一疆域变化节点')
            : isEn ? 'Next historical node' : this._zh('下一历史节点')
        );
      }
    }

    stepTimelineNode(dir) {
      if (this.challenge) return;
      this._recordGestureClick();
      this.stopAutoplay();
      if (this.activeCustomRoute) {
        this.stepCustomRoute(dir > 0 ? 1 : -1);
        return;
      }
      if (this.activePerson) {
        if (this.personTimer) {
          clearInterval(this.personTimer);
          this.personTimer = null;
          if (typeof this.silenceNarrator === 'function') this.silenceNarrator();
          this._updateAutoplayUi();
        }
        if (typeof this.stepPersonEvent === 'function') this.stepPersonEvent(dir > 0 ? 1 : -1);
        return;
      }
      const territoryOnly = this._isMilestonesHidden();
      const curDyn = this.dynasties[this.dynastyIdx];
      if (!territoryOnly && curDyn && Array.isArray(curDyn.milestones)) {
        const sameYrIdxs = [];
        curDyn.milestones.forEach((m, idx) => {
          if (this._clampYearToDynasty(curDyn, m.year) === this.year) {
            sameYrIdxs.push(idx);
          }
        });
        if (sameYrIdxs.length > 1) {
          const curMIdx = this._activeMilestoneIndex(curDyn);
          const pos = sameYrIdxs.indexOf(curMIdx);
          const nextPos = pos + (dir > 0 ? 1 : -1);
          if (pos !== -1 && nextPos >= 0 && nextPos < sameYrIdxs.length) {
            const targetM = curDyn.milestones[sameYrIdxs[nextPos]];
            this.openMilestoneBalloon(curDyn, targetM, { fromStep: true });
            this._ensureMilestoneInView(curDyn, targetM);
            return;
          }
        }
      }
      if (!territoryOnly && !this._timelineStepYears) {
        const yrs = new Set();
        for (const d of this.dynasties) {
          yrs.add(d.fromYear);
          for (const m of d.milestones || []) {
            yrs.add(this._clampYearToDynasty(d, m.year));
          }
        }
        this._timelineStepYears = Array.from(yrs).sort((a, b) => a - b);
      }
      const list = territoryOnly ? this._territoryStepYears() : this._timelineStepYears;
      let targetY = this.year;
      if (dir > 0) {
        const nextY = list.find((y) => y > this.year && y <= this.maxYear);
        if (nextY === undefined) return;
        targetY = nextY;
      } else {
        targetY = this.minYear;
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i] < this.year && list[i] >= this.minYear) {
            targetY = list[i];
            break;
          }
        }
        if (targetY === this.year) return;
      }
      this.jumpToYear(targetY);
      const nextDyn = this.dynasties[this.dynastyIdx];
      if (!territoryOnly && nextDyn && Array.isArray(nextDyn.milestones)) {
        const matched = nextDyn.milestones.filter(
          (m) => this._clampYearToDynasty(nextDyn, m.year) === this.year
        );
        if (matched.length > 1) {
          this.openMilestoneBalloon(nextDyn, dir > 0 ? matched[0] : matched[matched.length - 1], {
            fromStep: true,
          });
        }
        const activeM =
          this.activeMilestone && this.activeMilestone.dynastyKey === nextDyn.key
            ? this.activeMilestone.milestone
            : matched[matched.length - 1];
        if (activeM && activeM.coord) {
          this._ensureMilestoneInView(nextDyn, activeM);
        }
      }
    }

    // ---------------- Autoplay ----------------
    _autoplayIntervalMs() {
      const speed = Number(this.playSpeed) > 0 ? Number(this.playSpeed) : 1;
      return Math.max(20, Math.round(AUTOPLAY_TICK_MS / speed));
    }

    _personAutoplayIntervalMs() {
      const speed = Number(this.playSpeed) > 0 ? Number(this.playSpeed) : 1;
      return Math.max(150, Math.round(PERSON_AUTOPLAY_STEP_MS / speed));
    }

    _updatePlaySpeedUi() {
      const speed = Number(this.playSpeed) > 0 ? Number(this.playSpeed) : 1;
      const labelText = `${speed}×`;
      const lbl = this._id('lbl-play-speed');
      if (lbl) lbl.textContent = labelText;
      const btn = this._id('act-play-speed');
      if (!btn) return;
      if (!lbl) btn.textContent = labelText;
      btn.classList.toggle('is-custom-speed', speed !== 1);
      const isEn = this.locale === 'en';
      btn.setAttribute('aria-label', isEn ? `Playback speed ${labelText}` : this._zh(`播放倍速 ${labelText}`));
      btn.title = isEn
        ? `Playback speed ${labelText} (click to cycle 0.5× / 1× / 2× / 4×)`
        : this._zh(`播放倍速 ${labelText}（点击切换 0.5× / 1× / 2× / 4×）`);
    }

    setPlaySpeed(speed) {
      const numeric = Number(speed);
      if (!PLAY_SPEED_STEPS.includes(numeric)) return this.playSpeed;
      this.playSpeed = numeric;
      this._updatePlaySpeedUi();
      if (this.playing && this.playInterval) {
        clearInterval(this.playInterval);
        this.playInterval = setInterval(() => this._autoplayTick(), this._autoplayIntervalMs());
      }
      if (this.personTimer && this.activePerson) {
        clearInterval(this.personTimer);
        this.personTimer = setInterval(
          () => {
            if (typeof this._personAutoplayTick === 'function') this._personAutoplayTick();
          },
          this._personAutoplayIntervalMs()
        );
      }
      if (this.narrating && typeof this.onNarratorSpeedChange === 'function') {
        this.onNarratorSpeedChange();
      }
      return this.playSpeed;
    }

    cyclePlaySpeed() {
      if (this.challenge) return this.playSpeed;
      const curIdx = PLAY_SPEED_STEPS.indexOf(Number(this.playSpeed));
      const nextSpeed = PLAY_SPEED_STEPS[(curIdx >= 0 ? curIdx + 1 : 1) % PLAY_SPEED_STEPS.length];
      return this.setPlaySpeed(nextSpeed);
    }

    _updateAutoplayUi() {
      const btn = this._id('act-autoplay');
      if (!btn) return;
      const isPlaying = Boolean(this.playing || this.personTimer);
      const dock = this._id('scrubber-dock');
      if (dock && dock.classList) dock.classList.toggle('is-autoplaying', Boolean(this.playing));
      btn.innerHTML = isPlaying ? SVG_ICONS.pause : SVG_ICONS.play;
      btn.classList.toggle('is-playing', isPlaying);
      btn.setAttribute('aria-pressed', String(isPlaying));
      const actionLbl = isPlaying
        ? this.locale === 'en'
          ? 'Pause'
          : this._zh('暂停')
        : this.locale === 'en'
          ? 'Play'
          : this._zh('播放');
      btn.setAttribute('aria-label', actionLbl);
      btn.title = isPlaying
        ? this.locale === 'en'
          ? 'Pause timeline autoplay (Space)'
          : this._zh('暂停时间轴播放（空格）')
        : this.uiStr('play_title', '自动播放 / 暂停（空格）');
      const personPlayBtn = this._id('act-person-play');
      if (personPlayBtn) {
        const pPlaying = Boolean(this.personTimer);
        const pLabel = pPlaying
          ? this.locale === 'en'
            ? 'Pause'
            : this._zh('暂停')
          : this.locale === 'en'
            ? 'Autoplay'
            : this._zh('自动播放');
        personPlayBtn.classList.toggle('is-playing', pPlaying);
        personPlayBtn.setAttribute('aria-pressed', String(pPlaying));
        personPlayBtn.innerHTML = `${pPlaying ? SVG_ICONS.pause : SVG_ICONS.play}<span>${pLabel}</span>`;
      }
    }

    startAutoplay() {
      if (this.challenge) return;
      if (this.personTimer) {
        clearInterval(this.personTimer);
        this.personTimer = null;
      }
      if (this.year >= this.maxYear) this.jumpToYear(this.minYear);
      this.playing = true;
      this.closeMilestoneBalloon();
      this._updateAutoplayUi();
      // Leave the starting frame on screen for one event beat before the first jump.
      this.playHoldTicks = this._isMilestonesHidden()
        ? AUTOPLAY_MAP_CHANGE_TICKS
        : AUTOPLAY_EVENT_TICKS;
      this._syncAutoMilestoneBalloon(this.dynasties[this.dynastyIdx]);
      if (this.narrating && typeof this.speakCurrentState === 'function') {
        this.speakCurrentState({ forceIntro: true });
      }
      this.playInterval = setInterval(() => this._autoplayTick(), this._autoplayIntervalMs());
    }

    // Sorted years the autoplay lands on: every milestone year plus each dynasty opening.
    // `hold` marks the nodes that redraw the map (border change, dynasty opening, or same-year
    // snapshot switch) so the border diff gets the longer dwell. When the events layer is hidden,
    // autoplay visits only territory-snapshot transitions.
    _autoplayStops() {
      if (this._isMilestonesHidden()) {
        if (!this._territoryAutoplayStopList) {
          this._territoryAutoplayStopList = this._territoryStepYears().map((year) => ({
            year,
            hold: true,
          }));
        }
        return this._territoryAutoplayStopList;
      }
      if (!this._autoplayStopList) {
        const holdByYear = new Map();
        const mark = (year, hold) => holdByYear.set(year, Boolean(holdByYear.get(year) || hold));
        for (const d of this.dynasties) {
          mark(d.fromYear, true);
          const phaseYears = new Set(
            (d.phases || [])
              .map((ph) => ph.until)
              .filter((u) => u > d.fromYear && u < d.toYear)
          );
          for (const m of d.milestones || []) {
            const my = this._clampYearToDynasty(d, m.year);
            mark(my, phaseYears.has(my));
          }
        }
        this._autoplayStopList = [...holdByYear]
          .map(([year, hold]) => ({ year, hold }))
          .sort((a, b) => a.year - b.year);
      }
      return this._autoplayStopList;
    }

    _autoplayTick() {
      if (this.narrating && this._narratorSpeaking) return;
      if (this.playHoldTicks > 0) {
        this.playHoldTicks--;
        return;
      }
      if (this.year >= this.maxYear) {
        this.stopAutoplay();
        return;
      }
      const stop = this._autoplayStops().find((s) => s.year > this.year);
      const next = stop ? Math.min(stop.year, this.maxYear) : this.maxYear;
      // This tick already counts as the first beat on the new node; a camera pan inside
      // jumpToYear may raise playHoldTicks further (see _syncAutoMilestoneBalloon).
      this.playHoldTicks = (stop && stop.hold ? AUTOPLAY_MAP_CHANGE_TICKS : AUTOPLAY_EVENT_TICKS) - 1;
      this.jumpToYear(next === 0 ? 1 : next);
    }

    stopAutoplay() {
      this.playing = false;
      if (this.playInterval) {
        clearInterval(this.playInterval);
        this.playInterval = null;
      }
      if (this.personTimer) {
        clearInterval(this.personTimer);
        this.personTimer = null;
      }
      if (typeof this.silenceNarrator === 'function') {
        this.silenceNarrator();
      }
      this._updateAutoplayUi();
      const cur = this.dynasties[this.dynastyIdx];
      if (cur) this._syncAutoMilestoneBalloon(cur);
      this._scheduleUrlSync();
    }

    // ---------------- Classical Guqin Music Player ----------------
    static get GUQIN_TRACKS() {
      return (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.GUQIN_TRACKS) || [];
    }

    _ensureMusicAudio() {
      if (this.musicAudio) return this.musicAudio;
      const audio = new Audio();
      audio.preload = 'auto';
      audio.playsInline = true;
      audio.volume = 0.48;
      audio.addEventListener('ended', () => {
        if (this.musicPlaying) this.nextMusicTrack();
      });
      audio.addEventListener('error', () => {
        this._handleMusicLoadError(audio._playSeq);
      });
      this.musicAudio = audio;
      return audio;
    }

    _handleMusicLoadError(seq) {
      if (!this.musicPlaying || seq !== this._musicPlaySeq) return;
      const tracks = HistoricalAtlasController.GUQIN_TRACKS;
      const t = tracks.length ? tracks[this.musicTrackIdx % tracks.length] : null;
      const audio = this.musicAudio;
      if (audio && t && t.ogg && !audio._triedFallback) {
        audio._triedFallback = true;
        const nextSeq = (this._musicPlaySeq = (this._musicPlaySeq || 0) + 1);
        audio._playSeq = nextSeq;
        audio.src = t.ogg;
        audio.play().catch((err) => {
          if (err && err.name === 'AbortError') return;
          if (nextSeq !== this._musicPlaySeq) return;
          this.musicPlaying = false;
          audio.pause();
          this._updateMusicUi();
        });
      } else {
        this.musicPlaying = false;
        if (audio) audio.pause();
        this._updateMusicUi();
      }
    }

    _playCurrentMusicTrack() {
      const tracks = HistoricalAtlasController.GUQIN_TRACKS;
      const t = tracks.length ? tracks[this.musicTrackIdx % tracks.length] : null;
      if (!t) return;
      const seq = (this._musicPlaySeq = (this._musicPlaySeq || 0) + 1);
      const audio = this._ensureMusicAudio();
      audio._triedFallback = false;
      audio._playSeq = seq;
      audio.src = t.mp3;
      this.musicPlaying = true;
      this._updateMusicUi();
      audio.play().catch((err) => {
        if (err && err.name === 'AbortError') return;
        if (err && err.name === 'NotAllowedError') {
          if (seq === this._musicPlaySeq) {
            this.musicPlaying = false;
            this._updateMusicUi();
          }
          return;
        }
        this._handleMusicLoadError(seq);
      });
    }

    toggleMusic() {
      if (this.musicPlaying) {
        this._musicPlaySeq = (this._musicPlaySeq || 0) + 1;
        this.musicPlaying = false;
        if (this.musicAudio) this.musicAudio.pause();
        this._updateMusicUi();
      } else {
        this._playCurrentMusicTrack();
      }
    }

    nextMusicTrack() {
      const tracks = HistoricalAtlasController.GUQIN_TRACKS;
      if (!tracks.length) return;
      this.musicTrackIdx = (this.musicTrackIdx + 1) % tracks.length;
      if (this.musicPlaying) {
        this._playCurrentMusicTrack();
      } else {
        this._updateMusicUi();
      }
    }

    _updateMusicUi() {
      const btn = this._id('act-music');
      const lbl = this._id('lbl-music');
      const nextBtn = this._id('act-music-next');
      if (!btn || !lbl) return;
      const tracks = HistoricalAtlasController.GUQIN_TRACKS;
      const cur = tracks.length ? tracks[this.musicTrackIdx % tracks.length] : null;
      if (!cur) return;
      const trackName = this.locale === 'en' ? cur.en : this._zh(cur.zh);
      btn.classList.toggle('is-active', this.musicPlaying);
      if (this.musicPlaying) {
        lbl.textContent = this.locale === 'en' ? `Guqin · ${trackName}` : this._zh(`雅乐 · ${cur.zh}`);
      } else {
        lbl.textContent = this.locale === 'en' ? 'Guqin' : this._zh('雅乐');
      }
      btn.title =
        this.locale === 'en'
          ? `Classical Guqin Music (${cur.en})`
          : this._zh(`古琴雅乐（当前曲目：《${cur.zh}》）`);
      if (nextBtn) {
        nextBtn.classList.toggle('is-hidden', !this.musicPlaying);
        nextBtn.title =
          this.locale === 'en' ? 'Switch Guqin Track' : this._zh('切换下一首古琴曲');
      }
    }

    // ---------------- Camera Pan & Zoom ----------------
    _invalidateTypographyLayout() {
      this._typoDirty = true;
    }

    _runWithDeferredTypography(fn) {
      this._deferTypographyDepth = (this._deferTypographyDepth || 0) + 1;
      try {
        fn();
      } finally {
        this._deferTypographyDepth--;
        if (this._deferTypographyDepth === 0 && this._typoDirty) {
          this._rescaleSvgTypography();
        }
      }
    }

    _scheduleCameraUpdate() {
      if (this._camRaf !== null) return;
      this._camRaf = requestAnimationFrame(() => {
        this._camRaf = null;
        this._applyCamera();
      });
    }

    _cancelPendingHover() {
      if (this._hoverRaf != null) {
        cancelAnimationFrame(this._hoverRaf);
        this._hoverRaf = null;
      }
      this._pendingHoverEvent = null;
    }

    _commitStageTransform() {
      if (this._stageWrap && this._stageWrap.style && this._stageWrap.style.transform) {
        this._stageWrap.style.transform = '';
      }
      if (this.svg && typeof this.svg.setAttribute === 'function') {
        const vb = `${this.camera.x.toFixed(1)} ${this.camera.y.toFixed(1)} ${this.camera.w.toFixed(1)} ${this.camera.h.toFixed(1)}`;
        if (vb !== this._lastCameraViewBox) {
          this.svg.setAttribute('viewBox', vb);
          this._lastCameraViewBox = vb;
        }
      }
      this._baseViewBoxCam = {
        x: this.camera.x,
        y: this.camera.y,
        w: this.camera.w,
        h: this.camera.h,
      };
    }

    _getUnscaledSvgRect() {
      if (this._stageWrap && this._stageWrap.style && this._stageWrap.style.transform) {
        this._commitStageTransform();
      }
      return this.svg.getBoundingClientRect();
    }

    _finishCameraMotion() {
      if (this._camRaf !== null) return;
      clearTimeout(this._cameraSettleTimer);
      this._cameraSettleTimer = null;
      this._commitStageTransform();
      this._cameraViewportRect = null;
      const rect = this.svg.getBoundingClientRect();
      this._cameraViewportRect = rect;
      this.svg.classList.remove('is-camera-moving');
      if (this.viewportFrame && this.viewportFrame.classList) {
        this.viewportFrame.classList.remove('is-camera-moving');
      }
      if (
        this._typoDirty ||
        this._lastTypographyWidth === undefined ||
        Math.abs(this.camera.w - this._lastTypographyWidth) > 0.05
      ) {
        const zoomOnly = !this._typoDirty && this._lastTypographyWidth !== undefined;
        this._rescaleSvgTypography({ zoomOnly });
      }
      this._updateScaleBar(rect);
      if (this.activeMilestone) this._positionMilestoneBalloon(rect);
      this._scheduleTerrainTiles();
    }

    _applyCamera(forceTypography = false) {
      // Direct camera changes (reset, deep links, pointerup) supersede a queued
      // input frame. Read the viewport before invalidating SVG layout.
      if (this._camRaf !== null) {
        cancelAnimationFrame(this._camRaf);
        this._camRaf = null;
      }
      this._cancelPendingHover();
      if (forceTypography) this._cameraViewportRect = null;
      const cachedRect =
        (this.dragState && this.dragState.rect) ||
        (this.pinchState && this.pinchState.rect) ||
        this._cameraViewportRect;
      const rect = cachedRect || this._getUnscaledSvgRect();
      const viewBox = `${this.camera.x.toFixed(1)} ${this.camera.y.toFixed(1)} ${this.camera.w.toFixed(1)} ${this.camera.h.toFixed(1)}`;
      const zoomChanged =
        this._lastTypographyWidth !== undefined &&
        Math.abs(this.camera.w - this._lastTypographyWidth) > 0.05;
      if (forceTypography) {
        clearTimeout(this._cameraSettleTimer);
        this._cameraSettleTimer = null;
        this.svg.classList.remove('is-camera-moving');
        if (this.viewportFrame && this.viewportFrame.classList) {
          this.viewportFrame.classList.remove('is-camera-moving');
        }
      } else if (this._lastCameraViewBox !== null && viewBox !== this._lastCameraViewBox) {
        this._cameraViewportRect = rect;
        this.hoverTip.classList.add('is-hidden');
        this._clearHoveredPrefecture();
        this.svg.classList.add('is-camera-moving');
        if (this.viewportFrame && this.viewportFrame.classList) {
          this.viewportFrame.classList.add('is-camera-moving');
        }
        if (!this.flyRaf) {
          clearTimeout(this._cameraSettleTimer);
          this._cameraSettleTimer = setTimeout(() => this._finishCameraMotion(), 120);
        }
      }
      this._commitStageTransform();
      // Keep typography scale(invScale) synchronized on every zoom frame via the
      // _zoomScaleNodes fast-path so font sizes scale smoothly without stepping.
      const needsTypography =
        forceTypography ||
        this._typoDirty ||
        this._lastTypographyWidth === undefined ||
        zoomChanged;
      if (needsTypography) {
        const zoomOnly = !this._typoDirty && this._lastTypographyWidth !== undefined;
        this._rescaleSvgTypography({ zoomOnly });
      }
      this._updateScaleBar(rect);
      this._syncResetCameraUi();
      if (this.activeMilestone) this._positionMilestoneBalloon(rect);
      if (forceTypography) this._scheduleTerrainTiles();
    }

    _syncResetCameraUi() {
      if (
        !this.viewportFrame ||
        !this.viewportFrame.classList ||
        typeof this.viewportFrame.classList.toggle !== 'function' ||
        !this.camera
      ) {
        return;
      }
      const def = this._getDefaultCamera();
      const dx = this.camera.x - def.x;
      const dy = this.camera.y - def.y;
      const moved =
        Boolean(this.activeCustomRoute) ||
        Math.abs(this.camera.w - def.w) > 8 ||
        Math.hypot(dx, dy) > 12;
      if (moved === this._lastCameraMoved) return;
      this._lastCameraMoved = moved;
      this.viewportFrame.classList.toggle('is-camera-moved', moved);
    }

    // ---------------- High-Resolution Terrain Tiles ----------------
    // The base relief (assets/terrain_relief.webp, 2 px per SVG unit) covers the
    // default view. Once the camera magnifies it past ~1 CSS px per image px,
    // Web Mercator hillshade tiles from assets/terrain/ fade in on top; the
    // base stays underneath so a slow tile never leaves a hole.
    _scheduleTerrainTiles() {
      if (!this.terrainTileLayer) return;
      clearTimeout(this._terrainTileTimer);
      this._terrainTileTimer = setTimeout(() => this._updateTerrainTiles(), 40);
    }

    _terrainReady() {
      return Boolean(
        !this._deferredLoadsHeld &&
          this.terrainTileLayer &&
          this.svg &&
          typeof document !== 'undefined' &&
          typeof document.createElementNS === 'function' &&
          typeof fetch === 'function'
      );
    }

    _loadTerrainIndex() {
      if (!this._terrainIndexPromise) {
        this._terrainIndexPromise = fetch('assets/terrain/index.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((idx) => {
            if (!idx || !idx.levels) return null;
            const levels = new Map();
            for (const [z, list] of Object.entries(idx.levels)) levels.set(Number(z), new Set(list));
            this._terrainTileSize = idx.tileSize || 256;
            this._terrainIndex = levels.size ? levels : null;
            return this._terrainIndex;
          })
          .catch(() => null);
      }
      return this._terrainIndexPromise;
    }

    // mode: 'commit' applies and stores level hysteresis (the rendered view), 'peek' applies it
    // without storing (predicting a flight's destination), 'free' ignores it (idle prefetch).
    _terrainTileLevel(cam, pxPerUnit, mode) {
      // Keep the default (reset) view on the base image; detail starts once the user zooms in.
      if (cam.w > this._getDefaultCamera().w * 0.8) return null;
      // Data Saver or a 2G/slow-3G link: the base relief is enough.
      const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
      if (conn && (conn.saveData || /(^|-)2g$|^3g$/.test(conn.effectiveType || ''))) return null;
      // Sized for CSS pixels, not device pixels: the relief is a 48%-opacity backdrop, and
      // matching retina density would quadruple the tiles per screen.
      const need = pxPerUnit * this.projector.scale;
      // Base image: 2 px per SVG unit (1 px while the 1160x780 mobile preview is up);
      // no gain while it is not being upscaled.
      const basePxPerUnit = this._usingMobileRelief ? 1 : 2;
      if (need <= basePxPerUnit * this.projector.scale * 0.85) return null;
      const ppd = (lz) => (this._terrainTileSize * 2 ** lz) / 360;
      const levels = [...this._terrainIndex.keys()].sort((a, b) => a - b);
      const maxPpd = this._isMobileViewport() ? 190 : Infinity;
      let z = levels[0];
      for (const lz of levels) {
        if (ppd(lz) > maxPpd) break;
        z = lz;
        if (ppd(lz) >= need * 0.8) break;
      }
      if (mode !== 'free') {
        // Hysteresis: small zoom steps keep the current level instead of refetching a screenful.
        const cur = this._terrainTileZ;
        if (cur !== undefined && levels.includes(cur) && ppd(cur) <= maxPpd) {
          if (ppd(cur) >= need * 0.65 && ppd(cur) <= need * 2.4) z = cur;
        }
        if (mode === 'commit') this._terrainTileZ = z;
      }
      return z;
    }

    // Tiles covering what `cam` shows, nearest to the viewport centre first.
    _terrainTilesFor(cam, mode) {
      const rect = this._cameraViewportRect || this.svg.getBoundingClientRect();
      // The SVG letterboxes the camera box (xMidYMid meet), so the visible area can exceed it.
      const pxPerUnit = rect.width && rect.height ? Math.min(rect.width / cam.w, rect.height / cam.h) : 0;
      const z = this.terrainMode && pxPerUnit ? this._terrainTileLevel(cam, pxPerUnit, mode) : null;
      if (z === null) return [];
      const visW = rect.width / pxPerUnit;
      const visH = rect.height / pxPerUnit;
      const cx = cam.x + cam.w / 2;
      const cy = cam.y + cam.h / 2;
      const [west, north] = this.projector.toGeo(cx - visW / 2, cy - visH / 2);
      const [east, south] = this.projector.toGeo(cx + visW / 2, cy + visH / 2);
      const [lonC, latC] = this.projector.toGeo(cx, cy);
      const n = 2 ** z;
      const tileX = (lon) => ((lon + 180) / 360) * n;
      const tileY = (lat) => {
        const r = Math.max(-85, Math.min(85, lat)) * DEG_TO_RAD;
        return ((1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2) * n;
      };
      const x0 = Math.max(0, Math.floor(tileX(west)));
      const x1 = Math.min(n - 1, Math.floor(tileX(east)));
      const y0 = Math.max(0, Math.floor(tileY(north)));
      const y1 = Math.min(n - 1, Math.floor(tileY(south)));
      const fx = tileX(lonC);
      const fy = tileY(latC);
      const minZ = Math.min(...this._terrainIndex.keys());
      const out = new Map();
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const dist = Math.hypot(x + 0.5 - fx, y + 0.5 - fy);
          // Fall back to the nearest coarser level where the finest one was not built.
          for (let lz = z; lz >= minZ; lz--) {
            const d = z - lz;
            const t = { z: lz, x: x >> d, y: y >> d, dist, top: lz === z };
            if (this._terrainIndex.get(lz).has(`${t.x}_${t.y}`)) {
              const key = `${t.z}/${t.x}/${t.y}`;
              const prev = out.get(key);
              if (!prev || prev.dist > dist) out.set(key, t);
              break;
            }
          }
        }
      }
      return [...out].sort((a, b) => a[1].dist - b[1].dist);
    }

    // Warm the HTTP cache without touching the DOM.
    _prefetchTerrainTiles(tiles, limit) {
      if (typeof Image !== 'function') return;
      if (!this._terrainPrefetched) this._terrainPrefetched = new Set();
      let sent = 0;
      for (const [key, t] of tiles) {
        if (sent >= limit) break;
        if (this._terrainPrefetched.has(key) || (this._terrainTiles && this._terrainTiles.has(key))) continue;
        this._terrainPrefetched.add(key);
        const img = new Image();
        img.decoding = 'async';
        if ('fetchPriority' in img) img.fetchPriority = 'low';
        img.src = `assets/terrain/${t.z}/${t.x}/${t.y}.webp`;
        sent++;
      }
    }

    // A camera flight is starting: fetch the destination's tiles while it is in the air.
    _prefetchTerrainForTarget(targetCam, zoomInput) {
      if (!this._terrainReady() || !this.terrainMode) return;
      if (targetCam.w > this._getDefaultCamera().w * 0.8) return;
      if (!this._terrainIndex) {
        this._loadTerrainIndex().then((idx) => {
          if (idx) this._prefetchTerrainForTarget(targetCam, zoomInput);
        });
        return;
      }
      clearTimeout(this._terrainTargetTimer);
      const run = () => this._prefetchTerrainTiles(this._terrainTilesFor(targetCam, 'peek'), 48);
      // Wheel ticks retarget every few ms; wait for the target to stop moving.
      if (zoomInput) this._terrainTargetTimer = setTimeout(run, 60);
      else run();
    }

    // The screen is complete: quietly fetch the centre of the next zoom-in and zoom-out views.
    _prefetchTerrainNeighbours() {
      const cam = this.camera;
      const cx = cam.x + cam.w / 2;
      const cy = cam.y + cam.h / 2;
      const zin = { x: cx - cam.w / 4, y: cy - cam.h / 4, w: cam.w / 2, h: cam.h / 2 };
      const zout = { x: cx - cam.w, y: cy - cam.h, w: cam.w * 2, h: cam.h * 2 };
      this._prefetchTerrainTiles(
        [...this._terrainTilesFor(zin, 'free').slice(0, 6), ...this._terrainTilesFor(zout, 'free').slice(0, 9)],
        15
      );
    }

    _updateTerrainTiles() {
      const layer = this.terrainTileLayer;
      if (!this._terrainReady()) return;
      if (
        (!this._terrainTiles || !this._terrainTiles.size) &&
        (!this.terrainMode || this.camera.w > this._getDefaultCamera().w * 0.8)
      ) {
        return;
      }
      if (!this._terrainIndex) {
        this._loadTerrainIndex().then((idx) => {
          if (idx) this._updateTerrainTiles();
        });
        return;
      }
      if (!this._terrainTiles) this._terrainTiles = new Map();
      const want = new Map(this._terrainTilesFor(this.camera, 'commit'));

      const stale = [...this._terrainTiles.keys()].filter((k) => !want.has(k));
      const dropStale = () => {
        for (const k of stale) {
          if (want.has(k)) continue;
          const el = this._terrainTiles.get(k);
          if (el && el.parentNode) el.parentNode.removeChild(el);
          this._terrainTiles.delete(k);
        }
      };
      const fresh = [...want].filter(([k]) => !this._terrainTiles.has(k));
      if (!fresh.length) {
        dropStale();
        return;
      }
      let pending = fresh.length;
      const gen = (this._terrainTileGen = (this._terrainTileGen || 0) + 1);
      const settle = () => {
        if (--pending > 0 || gen !== this._terrainTileGen) return;
        dropStale();
        const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback : (fn) => setTimeout(fn, 200);
        idle(() => {
          if (gen === this._terrainTileGen) this._prefetchTerrainNeighbours();
        });
      };
      clearTimeout(this._terrainStaleTimer);
      this._terrainStaleTimer = setTimeout(() => {
        if (gen === this._terrainTileGen) dropStale();
      }, 2500);
      const NS = 'http://www.w3.org/2000/svg';
      // `fresh` is centre-out, so the tiles the user is looking at are requested first.
      for (const [key, t] of fresh) {
        const n = 2 ** t.z;
        const lonW = (t.x / n) * 360 - 180;
        const lonE = ((t.x + 1) / n) * 360 - 180;
        const latN = Math.atan(Math.sinh(Math.PI * (1 - (2 * t.y) / n))) * RAD_TO_DEG;
        const latS = Math.atan(Math.sinh(Math.PI * (1 - (2 * (t.y + 1)) / n))) * RAD_TO_DEG;
        const [px0, py0] = this.projector.toScreen(lonW, latN);
        const [px1, py1] = this.projector.toScreen(lonE, latS);
        const img = document.createElementNS(NS, 'image');
        img.setAttribute('class', 'terrain-tile');
        // A hair of overlap hides anti-aliased seams between neighbours.
        img.setAttribute('x', (px0 - 0.02).toFixed(3));
        img.setAttribute('y', (py0 - 0.02).toFixed(3));
        img.setAttribute('width', (px1 - px0 + 0.04).toFixed(3));
        img.setAttribute('height', (py1 - py0 + 0.04).toFixed(3));
        img.setAttribute('preserveAspectRatio', 'none');
        img.addEventListener('load', () => {
          img.classList.add('is-loaded');
          settle();
        });
        img.addEventListener('error', settle);
        img.setAttribute('href', `assets/terrain/${t.z}/${t.x}/${t.y}.webp`);
        // Coarser fallback tiles sit beneath finer neighbours they overlap.
        if (t.top) layer.appendChild(img);
        else layer.insertBefore(img, layer.firstChild);
        this._terrainTiles.set(key, img);
      }
    }

    _updateScaleBar(viewportRect = null) {
      const lblEl = this._id('scale-label-text');
      const barEl = this._id('scale-ruler-bar');
      if (!lblEl || !barEl || !this.svg) return;
      const rect = viewportRect || (this.dragState && this.dragState.rect) || this.svg.getBoundingClientRect();
      const rw = rect.width || 1000;
      const rh = rect.height || 700;
      const screenScale = Math.min(rw / this.camera.w, rh / this.camera.h);
      const [, centerLat] = this.projector.toGeo(
        this.camera.x + this.camera.w * 0.5,
        this.camera.y + this.camera.h * 0.5
      );
      const clampedLat = Math.max(-70, Math.min(70, centerLat || 34));
      const kmPerSvgUnit =
        (111.32 * Math.cos(clampedLat * DEG_TO_RAD)) / this.projector.scale;
      const kmPerCssPx = kmPerSvgUnit / Math.max(0.05, screenScale);

      const candidates = [20, 50, 100, 200, 500, 1000, 1500];
      let bestKm = 500;
      let bestDiff = Infinity;
      for (const km of candidates) {
        const px = km / kmPerCssPx;
        const diff = Math.abs(px - 86);
        if (px >= 48 && px <= 145 && diff < bestDiff) {
          bestDiff = diff;
          bestKm = km;
        }
      }
      const barPx = Math.max(44, Math.min(150, Math.round(bestKm / kmPerCssPx)));
      const width = `${barPx}px`;
      const label = `${bestKm} km`;
      if (barEl.style.width !== width) barEl.style.width = width;
      if (lblEl.textContent !== label) lblEl.textContent = label;
    }

    _isMobileViewport() {
      const vw =
        this._bootInnerWidth !== undefined
          ? this._bootInnerWidth
          : typeof window !== 'undefined'
            ? window.innerWidth
            : 0;
      return typeof vw === 'number' && vw > 0 && vw <= 900;
    }

    _syncTogglePaneButton() {
      const btn = this._id('act-toggle-pane');
      if (!btn) return;
      const isCollapsed = this._isMobileViewport()
        ? !this.mobileChronicleOpen
        : Boolean(this.paneCollapsed);
      const arrow = isCollapsed ? '‹' : '›';
      const label = isCollapsed
        ? this.locale === 'en'
          ? 'Info'
          : this._zh('史志')
        : this.locale === 'en'
          ? 'Full'
          : this._zh('全图');
      btn.innerHTML = `<span class="tp-arrow" aria-hidden="true">${arrow}</span><span class="tp-label" id="lbl-toggle-pane">${label}</span>`;
      btn.classList.toggle('is-collapsed', isCollapsed);
      btn.title = isCollapsed
        ? this.locale === 'en'
          ? 'Expand chronicle pane'
          : this._zh('展开编年侧栏')
        : this.locale === 'en'
          ? 'Collapse chronicle pane (Full-map view)'
          : this._zh('收起编年侧栏（全屏看图）');
      if (typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-label', btn.title);
      }
    }

    toggleChroniclePane(force) {
      this.paneCollapsed = force !== undefined ? force : !this.paneCollapsed;
      const body = this._id('workspace-body');
      if (body) body.classList.toggle('is-pane-collapsed', this.paneCollapsed);
      this._syncTogglePaneButton();
      setTimeout(() => {
        this._cameraViewportRect = null;
        this._updateScaleBar();
        if (this.activeMilestone) this._positionMilestoneBalloon();
      }, 240);
    }

    toggleMobileChronicle(force) {
      const wasOpen = Boolean(this.mobileChronicleOpen);
      this.mobileChronicleOpen =
        force !== undefined ? force : !this.mobileChronicleOpen;
      // The sheet is a grid row, so toggling it resizes the map over a 0.22s transition.
      if (wasOpen !== this.mobileChronicleOpen) this._mobileSheetToggledAt = Date.now();
      const cur = this.dynasties[this.dynastyIdx];
      if (this.mobileChronicleOpen) {
        if (this.paneCollapsed) {
          this.paneCollapsed = false;
          this._paneAutoCollapsed = false;
          const bodyEl = this._id('workspace-body');
          if (bodyEl) bodyEl.classList.remove('is-pane-collapsed');
        }
        this.closeMilestoneBalloon();
        this.closeGenealogyCard();
        if (this.challenge && this._isMobileViewport()) {
          this.stopChallenge(true);
        }
      }
      const pane = this._id('chronicle-pane');
      const activeIdx = cur && !this.activePolity ? this._activeMilestoneIndex(cur) : -1;
      if (pane && (!this.mobileChronicleOpen || activeIdx <= 0)) {
        pane.scrollTop = 0;
      }
      const body = this._id('workspace-body');
      if (body) {
        body.classList.toggle('is-mobile-chronicle-open', this.mobileChronicleOpen);
      }
      if (this.mobileChronicleOpen && cur) {
        if (typeof this._highlightCurrentMilestone === 'function') {
          this._highlightCurrentMilestone(cur);
        }
        if (pane && activeIdx > 0) {
          this._scrollCurrentMilestoneIntoView(pane, activeIdx, 'instant');
        }
      } else if (!this.mobileChronicleOpen && cur && typeof this._syncAutoMilestoneBalloon === 'function') {
        this._syncAutoMilestoneBalloon(cur);
      }
      this._updateMobileChronicleBtn(cur);
      this._syncTogglePaneButton();
      setTimeout(() => {
        if (pane && !this.mobileChronicleOpen) {
          pane.scrollTop = 0;
        } else if (pane && this.mobileChronicleOpen && activeIdx > 0) {
          this._scrollCurrentMilestoneIntoView(pane, activeIdx, 'instant');
        }
        this._updateScaleBar();
        if (this.activeMilestone) this._positionMilestoneBalloon();
      }, 230);
    }

    _updateMobileChronicleBtn(dynasty) {
      const btn = this._id('act-mobile-chronicle');
      if (!btn) return;
      const cur = dynasty || this.dynasties[this.dynastyIdx];
      const count = (cur && cur.milestones && cur.milestones.length) || 0;
      btn.setAttribute('aria-expanded', this.mobileChronicleOpen ? 'true' : 'false');
      if (this.mobileChronicleOpen) {
        btn.textContent = this.locale === 'en' ? 'Collapse ▾' : this._zh('收起史志 ▾');
      } else {
        const pane = this._id('chronicle-pane');
        const hasPeek = Boolean(
          pane && pane.classList && pane.classList.contains('has-mobile-peek') && this._isMobileViewport()
        );
        if (hasPeek) {
          btn.textContent =
            this.locale === 'en' ? `Events · ${count} ▲` : this._zh(`史志 · ${count} ▲`);
        } else {
          btn.textContent =
            this.locale === 'en'
              ? `Chronicle (${count}) ▲`
              : this._zh(`史志 · 事件 (${count}) ▲`);
        }
      }
    }

    _estimateLocalTextWidth(str, fontPx, letterSpacing = 0) {
      if (!str) return 0;
      let w = 0;
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        const isWide =
          (code >= 0x2e80 && code <= 0x9fff) ||
          (code >= 0xf900 && code <= 0xfaff) ||
          (code >= 0xff00 && code <= 0xffef);
        w += (isWide ? fontPx : fontPx * 0.56) + letterSpacing;
      }
      return w;
    }

    _rescaleSvgTypography(opts = null) {
      if (this._deferTypographyDepth > 0) {
        this._typoDirty = true;
        return;
      }
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const zoomOnly = Boolean(
        opts &&
          typeof opts === 'object' &&
          opts.zoomOnly &&
          !this._typoDirty &&
          this._lastTypographyWidth !== undefined &&
          this._lastViewportWidth === vw
      );
      if (!zoomOnly && this._stageWrap && this._stageWrap.style && this._stageWrap.style.transform) {
        this._commitStageTransform();
      }
      this._lastTypographyWidth = this.camera.w;
      this._lastViewportWidth = vw;
      this._typoDirty = false;
      const z = 1000 / this.camera.w;
      const isNarrowMobile = vw <= 640;
      const isMobile = vw <= 900;
      const mobileTypoBoost = isNarrowMobile ? 1.46 : isMobile ? 1.22 : 1.0;
      const s = (1 / Math.sqrt(z)) * mobileTypoBoost;
      const invScale = s.toFixed(3);
      const tier2MinZoom = isMobile ? 3.2 : 2.22;
      const showTier2 = z >= tier2MinZoom;
      const passMinZoom = isMobile ? 3.25 : 2.28;
      const showPasses = z >= passMinZoom;
      const showMobilePrefDetail = !isMobile || z >= 3.55;
      const effZ = z / (isNarrowMobile ? 1.42 : isMobile ? 1.18 : 1.0);
      const tier2Decay = showTier2
        ? Math.pow(Math.max(0, Math.min(1, (5.8 - effZ) / (5.8 - 2.22))), 1.15)
        : 1;
      const tier2PadX = 9.6 * tier2Decay * s;
      const tier2PadY = 5.8 * tier2Decay * s;
      const tier2MaxOv = effZ < 3.6 ? 0.03 : effZ < 5.8 ? 0.09 : 0.18;
      const tier2Bucket = !showTier2
        ? 0
        : effZ < 2.75
          ? 1
          : effZ < 3.45
            ? 2
            : effZ < 4.4
              ? 3
              : effZ < 5.7
                ? 4
                : effZ < 7.5
                  ? 5
                  : effZ < 10.5
                    ? 6
                    : 7;
      const tier2BucketChanged = this._lastTier2Bucket !== tier2Bucket;
      const primaryCullBucket =
        effZ < 1.5
          ? 0
          : effZ < 2.0
            ? 1
            : effZ < 2.6
              ? 2
              : effZ < 3.4
                ? 3
                : effZ < 4.5
                  ? 4
                  : effZ < 6.0
                    ? 5
                    : effZ < 8.0
                      ? 6
                      : effZ < 11.0
                        ? 7
                        : 8;
      const primaryCullBucketChanged = this._lastPrimaryCullBucket !== primaryCullBucket;
      const showCorridors = !this.grpCorridors.classList.contains('is-hidden');
      this.svg.classList.toggle('is-zoomed-cities', showTier2);
      this.svg.classList.toggle('is-zoomed-passes', showPasses);
      this.svg.classList.toggle('is-mobile-zoomed-detail', showMobilePrefDetail);
      this.svg.classList.toggle('is-corridors-hidden', !showCorridors);

      const showSettlements = !this.grpSettlements.classList.contains('is-hidden');
      const showPrefectures = !this.grpPrefectures.classList.contains('is-hidden');
      const showPolities = !this.grpPolities.classList.contains('is-hidden');
      const showMilestones = !this.grpMilestones.classList.contains('is-hidden');
      const showRivers = Boolean(
        this.grpRivers && (!this.grpRivers.classList || !this.grpRivers.classList.contains('is-hidden'))
      );
      const showProvNames = Boolean(
        this.grpProvNames &&
          (!this.grpProvNames.classList || !this.grpProvNames.classList.contains('is-hidden'))
      );
      const narrowMobileCull = isNarrowMobile && z < 3.4;
      const zoomStateKey = `${showTier2 ? 1 : 0}|${tier2Bucket}|${primaryCullBucket}|${showPasses ? 1 : 0}|${showMobilePrefDetail ? 1 : 0}|${narrowMobileCull ? 1 : 0}|${showCorridors ? 1 : 0}|${showSettlements ? 1 : 0}|${showPrefectures ? 1 : 0}|${showPolities ? 1 : 0}|${showMilestones ? 1 : 0}|${showRivers ? 1 : 0}|${showProvNames ? 1 : 0}`;

      // Fast path for pure zoom frames when no visibility tier threshold crossed:
      // only update scale(invScale) on visible nodes without re-querying DOM or flipping labels.
      if (
        zoomOnly &&
        this._zoomScaleNodes &&
        this._lastZoomStateKey === zoomStateKey
      ) {
        if (this._lastInvScale !== invScale) {
          this._lastInvScale = invScale;
          const items = this._zoomScaleNodes;
          for (let i = 0; i < items.length; i++) {
            const item = items[i];
            item.node.setAttribute('transform', item.prefix + invScale + item.suffix);
          }
          if (showProvNames) {
            const fontSize = (9.5 * s).toFixed(1);
            this.grpProvNames.querySelectorAll('.province-caption').forEach((node) => {
              setSvgAttribute(node, 'font-size', fontSize);
            });
          }
          if (this.activePerson && this.grpJourney) {
            this._rescaleActivePersonPins(vw, s, true);
          }
          if (this.challenge && this.grpChallenge) {
            this._rescaleQuizChip(vw, s);
          }
        }
        return;
      }

      const scaleNodes = [];
      const applyNodeScale = (node, xStr, yStr, rotStr = null) => {
        const prefix = `translate(${xStr},${yStr}) scale(`;
        const suffix = rotStr !== null ? `) rotate(${rotStr})` : ')';
        setSvgAttribute(node, 'transform', prefix + invScale + suffix);
        scaleNodes.push({ node, prefix, suffix });
      };

      // Scale static markers (milestones, journey waypoints, directional chevrons, challenge pins, genealogy overlays)
      this.svg
        .querySelectorAll(
          '.milestone-pin, #grp-corridor-nodes g[data-x], #grp-journey g[data-x], #grp-challenge g[data-x], #grp-genealogy g[data-x], #grp-annotations g[data-x]'
        )
        .forEach((node) => {
          if (this.activePerson && node.classList && node.classList.contains('journey-node')) {
            return;
          }
          const x = node.getAttribute('data-x');
          const y = node.getAttribute('data-y');
          const rot = node.getAttribute('data-rot');
          if (x !== null) {
            applyNodeScale(node, x, y, rot);
          }
        });

      // Keep active person numbered pins crisp & non-overlapping in real screen pixels at every zoom level
      if (this.activePerson && this.grpJourney) {
        this._rescaleActivePersonPins(vw, s, zoomOnly);
      }
      if (this.challenge && this.grpChallenge) {
        this._rescaleQuizChip(vw, s);
      }
      if (this.grpRivers) {
        this.grpRivers.querySelectorAll('.hydro-label').forEach((node) => {
          if (node.classList.contains('is-range') || node.classList.contains('is-detail-hydro')) {
            return;
          }
          const x = node.getAttribute('data-x');
          const y = node.getAttribute('data-y');
          const rot = node.getAttribute('data-rot') || '0';
          if (x !== null) {
            applyNodeScale(node, x, y, rot);
          }
        });
      }

      const occupied = [];
      const overlapArea = (box) => {
        let total = 0;
        for (let i = 0; i < occupied.length; i++) {
          const b = occupied[i];
          const ox = Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1);
          if (ox <= 0) continue;
          const oy = Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1);
          if (oy > 0) total += ox * oy;
        }
        return total;
      };
      // City-to-city breathing halos keep visible settlements comfortably spaced at mid-zoom
      // without penalizing lakeside/riverside regional seats (苏州/太湖, 洪州/鄱阳, 汴州/通济渠).
      const cityHaloBoxes = [];
      const cityHaloOverlap = (box) => {
        let total = 0;
        for (let i = 0; i < cityHaloBoxes.length; i++) {
          const b = cityHaloBoxes[i];
          const ox = Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1);
          if (ox <= 0) continue;
          const oy = Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1);
          if (oy > 0) total += ox * oy;
        }
        return total;
      };
      const pushCityHalo = (box, scale = 1) => {
        if (tier2PadX > 0.05) {
          const px = tier2PadX * scale;
          const py = tier2PadY * scale;
          cityHaloBoxes.push({
            x1: box.x1 - px,
            y1: box.y1 - py,
            x2: box.x2 + px,
            y2: box.y2 + py,
          });
        }
      };

      const settlementNodes = Array.from(this.svg.querySelectorAll('.settlement-node'));

      // Sync traced Tier-2 city visibility state and reserve all visible city dots and milestone pins
      for (const node of settlementNodes) {
        if (!zoomOnly && node.classList.contains('is-tier2')) {
          const nLng = parseFloat(node.dataset.lng);
          const nLat = parseFloat(node.dataset.lat);
          const isTraced =
            Boolean(this.activeTrace) &&
            !isNaN(nLng) &&
            !isNaN(nLat) &&
            this.projector.greatCircleKm(this.activeTrace, [nLng, nLat]) <= 28;
          node.classList.toggle('is-trace-city', isTraced);
        }
        const isPass = node.classList.contains('is-pass');
        const isT2 = node.classList.contains('is-tier2');
        if (isT2) continue;
        if (isPass) {
          if (!showCorridors || (!showPasses && !node.classList.contains('is-pass-trace'))) continue;
        } else if (!showSettlements) {
          continue;
        }
        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        const r = (node.classList.contains('is-capital') ? 5.2 : 3.8) * s;
        occupied.push({ x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r });
      }
      if (showMilestones) {
        this.svg.querySelectorAll('.milestone-pin').forEach((pin) => {
          if (
            pin.classList.contains('is-future') ||
            (pin.classList.contains('is-past-occluded') && !pin.classList.contains('is-active')) ||
            (pin.classList.contains('is-secondary-pin') &&
              !pin.classList.contains('is-current') &&
              !pin.classList.contains('is-active'))
          ) {
            return;
          }
          const mx = parseFloat(pin.getAttribute('data-x'));
          const my = parseFloat(pin.getAttribute('data-y'));
          if (!isNaN(mx)) {
            const pr =
              (pin.classList.contains('is-current') || pin.classList.contains('is-active')
                ? 3.9
                : 3.0) * s;
            occupied.push({
              x1: mx - pr,
              y1: my - pr,
              x2: mx + pr,
              y2: my + pr,
            });
          }
        });
      }
      const rotatedHydroBoxes = (cx, cy, hw, hh, ux, uy) => {
        if (Math.abs(uy) <= 0.25) {
          const ex = Math.abs(ux) * hw + Math.abs(uy) * hh;
          const ey = Math.abs(uy) * hw + Math.abs(ux) * hh;
          return [{ x1: cx - ex, y1: cy - ey, x2: cx + ex, y2: cy + ey }];
        }
        const segHw = hw * 0.36;
        const ex = Math.abs(ux) * segHw + Math.abs(uy) * hh;
        const ey = Math.abs(uy) * segHw + Math.abs(ux) * hh;
        const step = hw * 0.62;
        return [-step, 0, step].map((t) => {
          const sx = cx + t * ux;
          const sy = cy + t * uy;
          return { x1: sx - ex, y1: sy - ey, x2: sx + ex, y2: sy + ey };
        });
      };
      if (showRivers) {
        this.grpRivers.querySelectorAll('.hydro-label').forEach((hl) => {
          // Mountain-range and zoom-gated boundary-river names are background context:
          // city, polity, pass, and region labels must never yield to them.
          if (hl.classList.contains('is-range') || hl.classList.contains('is-detail-hydro')) return;
          const hx = parseFloat(hl.getAttribute('data-x'));
          const hy = parseFloat(hl.getAttribute('data-y'));
          if (!isNaN(hx) && !isNaN(hy)) {
            const isLake = hl.classList.contains('is-lake');
            const fPx = isLake ? 8.2 : hl.classList.contains('is-trunk') ? 8.6 : 7.4;
            const hw = (this._estimateLocalTextWidth(hl.textContent, fPx, 1.5) * 0.5 + (isLake ? 8 : 4)) * s;
            const hh = (isLake ? 8.5 : 5.5) * s;
            const rad = (parseFloat(hl.getAttribute('data-rot') || '0') || 0) * (Math.PI / 180);
            const boxes = rotatedHydroBoxes(hx, hy, hw, hh, Math.cos(rad), Math.sin(rad));
            for (let k = 0; k < boxes.length; k++) occupied.push(boxes[k]);
          }
        });
      }
      const regionCaptionNodes = Array.from(this.svg.querySelectorAll('.region-caption'));

      const pinnedCoords = [];
      if (this.grpJourney && this.grpJourney.firstChild) {
        const pScale = this._lastPersonPinScale || s;
        this.grpJourney.querySelectorAll('.journey-node').forEach((jn) => {
          const jx = parseFloat(jn.getAttribute('data-x'));
          const jy = parseFloat(jn.getAttribute('data-y'));
          const ox = parseFloat(jn.getAttribute('data-ox') || '0');
          const oy = parseFloat(jn.getAttribute('data-oy') || '0');
          if (!isNaN(jx) && !isNaN(jy)) {
            const isBead = jn.classList.contains('is-multi-bead');
            const px = jx + ox * pScale;
            const py = jy + oy * pScale;
            pinnedCoords.push([jx, jy]);
            const padR = (isBead ? 4.2 : 10.5) * pScale;
            occupied.push({ x1: px - padR, y1: py - padR, x2: px + padR, y2: py + padR });
            const lbl = jn.querySelector('.jn-label');
            if (
              lbl &&
              lbl.textContent &&
              !lbl.classList.contains('is-hover-only-label') &&
              lbl.style.display !== 'none'
            ) {
              const lx = parseFloat(lbl.getAttribute('x') || '0');
              const ly = parseFloat(lbl.getAttribute('y') || '-11.5');
              const anchor = lbl.getAttribute('text-anchor') || 'middle';
              const w = (this._estimateLocalTextWidth(lbl.textContent, 11.5, 0.5) + 14) * pScale;
              const bx = px + lx * pScale;
              const x1 = anchor === 'start' ? bx : anchor === 'end' ? bx - w : bx - w * 0.5;
              occupied.push({
                x1,
                y1: py + (ly - 10) * pScale,
                x2: x1 + w,
                y2: py + (ly + 5) * pScale,
              });
            }
          }
        });
      }
      if (this.grpGenealogy && this.grpGenealogy.firstChild) {
        this.grpGenealogy.querySelectorAll('g[data-x]').forEach((gn) => {
          const gx = parseFloat(gn.getAttribute('data-x'));
          const gy = parseFloat(gn.getAttribute('data-y'));
          if (!isNaN(gx) && !isNaN(gy)) {
            const lbl = gn.querySelector('.trace-pin-label');
            if (lbl && lbl.textContent) {
              pinnedCoords.push([gx, gy]);
              const hw = (this._estimateLocalTextWidth(lbl.textContent, 11, 0.5) * 0.5 + 8) * s;
              occupied.push({
                x1: gx - hw,
                y1: gy + 10 * s,
                x2: gx + hw,
                y2: gy + 26 * s,
              });
            }
          }
        });
      }

      const polLabelGroup = this.grpPolityLabels || this.grpPolities;
      const shapeSpanArea = (shape) => {
        if (!shape || !shape.coordinates) return Infinity;
        if (shape._spanArea !== undefined) return shape._spanArea;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        const walk = (arr) => {
          if (!Array.isArray(arr) || !arr.length) return;
          if (typeof arr[0] === 'number') {
            if (arr[0] < minX) minX = arr[0];
            if (arr[0] > maxX) maxX = arr[0];
            if (arr[1] < minY) minY = arr[1];
            if (arr[1] > maxY) maxY = arr[1];
          } else {
            for (let i = 0; i < arr.length; i++) walk(arr[i]);
          }
        };
        walk(shape.coordinates);
        const area = minX < maxX && minY < maxY ? (maxX - minX) * (maxY - minY) : Infinity;
        shape._spanArea = area;
        return area;
      };
      const polNodes = polLabelGroup
        ? Array.from(polLabelGroup.querySelectorAll('.polity-caption')).sort((a, b) => {
            const rank = (el) =>
              el.classList.contains('main')
                ? 0
                : el.classList.contains('rival')
                  ? 1
                  : el.classList.contains('protectorate')
                    ? 2
                    : 3;
            const dr = rank(a) - rank(b);
            return dr !== 0 ? dr : shapeSpanArea(a._polShape) - shapeSpanArea(b._polShape);
          })
        : [];
      const domesticPolNodes = polNodes.filter((n) => !n.classList.contains('neighbor'));
      const neighborPolNodes = polNodes.filter((n) => n.classList.contains('neighbor'));
      const polOffsets = [
        [0, 0],
        [0, 12],
        [0, -12],
        [-14, 0],
        [14, 0],
        [-12, 10],
        [12, 10],
        [-12, -10],
        [12, -10],
        [0, -16],
        [0, 16],
        [-22, 0],
        [22, 0],
        [-20, -15],
        [20, -15],
        [-20, 15],
        [20, 15],
        [-28, -20],
        [0, -26],
        [-34, 0],
        [34, 0],
        [28, -20],
        [-28, 20],
        [28, 20],
        [0, 26],
        [-44, -28],
        [-48, 0],
        [0, -42],
        [44, -28],
        [-44, 28],
        [44, 28],
        [48, 0],
        [0, 42],
        [-64, -22],
        [-64, 22],
        [64, -22],
        [64, 22],
        [0, -60],
        [0, 60],
      ];

      const polityBoxes = [];
      const polityOverlapStats = (box) => {
        const bArea = Math.max(1e-4, (box.x2 - box.x1) * (box.y2 - box.y1));
        let area = 0;
        let maxRatio = 0;
        for (let i = 0; i < polityBoxes.length; i++) {
          const p = polityBoxes[i];
          const ox = Math.min(box.x2, p.x2) - Math.max(box.x1, p.x1);
          if (ox <= 0) continue;
          const oy = Math.min(box.y2, p.y2) - Math.max(box.y1, p.y1);
          if (oy <= 0) continue;
          const ov = ox * oy;
          area += ov;
          const pArea = Math.max(1e-4, (p.x2 - p.x1) * (p.y2 - p.y1));
          const r = ov / pArea;
          if (r > maxRatio) maxRatio = r;
        }
        const selfRatio = area / bArea;
        if (selfRatio > maxRatio) maxRatio = selfRatio;
        return { area, maxRatio };
      };
      const pointInPolityBox = (px, py, pad = 0) => {
        for (let i = 0; i < polityBoxes.length; i++) {
          const p = polityBoxes[i];
          if (px >= p.x1 - pad && px <= p.x2 + pad && py >= p.y1 - pad && py <= p.y2 + pad) {
            return true;
          }
        }
        return false;
      };

      const layoutPolityCaption = (node, recordDomesticBox) => {
        const isNeighborCap = node.classList.contains('neighbor');
        const isProtectorateCap = node.classList.contains('protectorate');
        const isRivalCap = node.classList.contains('rival');
        // Keep the conservative box for polity-to-polity spacing in `occupied`; settlement
        // avoidance measures against the tighter rendered box in `polityBoxes`.
        const cssFontPx = isNeighborCap
          ? 14
          : isProtectorateCap
            ? 12
            : isRivalCap
              ? 15
              : 19;

        const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
        const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
        const ls = isNeighborCap ? 2.0 : isProtectorateCap ? 1.4 : 3.2;
        const hw = (this._estimateLocalTextWidth(node.textContent, cssFontPx, ls) * 0.5 + 5) * s;
        const hh = (cssFontPx * 0.56 + 3.5) * s;

        const pushPolityBox = (cx, cy) => {
          if (!recordDomesticBox) return;
          const text = node.textContent || '';
          let pHw;
          let pHh;
          if (this.locale === 'en') {
            const enPx = isProtectorateCap ? 9.5 : isRivalCap ? 11 : 13;
            const enLs = enPx * (isProtectorateCap ? 0.02 : 0.04);
            pHw = (this._estimateLocalTextWidth(text, enPx, enLs) * 0.56 + 3.0) * s;
            pHh = (enPx * 0.54 + 1.0) * s;
          } else {
            const zhPx = isProtectorateCap ? 12 : isRivalCap ? 15 : 19;
            const zhLs = isProtectorateCap ? 1.2 : isRivalCap ? 2.4 : 3.2;
            pHw = (this._estimateLocalTextWidth(text, zhPx, text.length > 1 ? zhLs : 0) * 0.5 + 2.0) * s;
            pHh = (zhPx * 0.52 + 2.0) * s;
          }
          polityBoxes.push({
            x1: cx - pHw,
            y1: cy - pHh,
            x2: cx + pHw,
            y2: cy + pHh,
          });
        };

        if (zoomOnly && node.dataset.placed === '1' && this._lastPolityTier2State === showTier2) {
          const lockedX = parseFloat(node.getAttribute('data-x'));
          const lockedY = parseFloat(node.getAttribute('data-y'));
          const lockedBox = {
            x1: lockedX - hw,
            y1: lockedY - hh,
            x2: lockedX + hw,
            y2: lockedY + hh,
          };
          if (!primaryCullBucketChanged || overlapArea(lockedBox) < 0.05 * s * s) {
            applyNodeScale(node, lockedX.toFixed(1), lockedY.toFixed(1));
            occupied.push(lockedBox);
            pushPolityBox(lockedX, lockedY);
            return;
          }
        }

        let bestX = baseX;
        let bestY = baseY;
        let bestBox = { x1: baseX - hw, y1: baseY - hh, x2: baseX + hw, y2: baseY + hh };
        let bestScore = Infinity;

        for (let i = 0; i < polOffsets.length; i++) {
          const [ox, oy] = polOffsets[i];
          const cx = baseX + ox * s;
          const cy = baseY + oy * s;
          const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
          const ov = overlapArea(candBox) + (ox * ox + oy * oy) * 0.0005 * s * s;
          if (ov >= bestScore) continue;
          if ((ox !== 0 || oy !== 0) && node._polShape) {
            const [lngC, latC] = this.projector.toGeo(cx, cy);
            if (!MercatorProjector.pointInShape(lngC, latC, node._polShape)) continue;
            const [lngL, latL] = this.projector.toGeo(cx - hw * 0.42, cy);
            const [lngR, latR] = this.projector.toGeo(cx + hw * 0.42, cy);
            const [lngT, latT] = this.projector.toGeo(cx, cy - hh * 0.42);
            const [lngB, latB] = this.projector.toGeo(cx, cy + hh * 0.42);
            if (
              !MercatorProjector.pointInShape(lngL, latL, node._polShape) ||
              !MercatorProjector.pointInShape(lngR, latR, node._polShape) ||
              !MercatorProjector.pointInShape(lngT, latT, node._polShape) ||
              !MercatorProjector.pointInShape(lngB, latB, node._polShape)
            ) {
              continue;
            }
          }
          bestScore = ov;
          bestX = cx;
          bestY = cy;
          bestBox = candBox;
          if (ov < 0.05 * s * s) break;
        }

        // Fallback for very small or narrow polities (e.g., 周, 韩, 中山) where 4-edge padding
        // was too tight: relax to center-point containment, but NEVER allow jumping outside _polShape.
        if (bestScore > 1.0 * s * s) {
          const fineFallbackOffsets = [
            [0, 0],
            [0, -4],
            [0, 4],
            [-5, 0],
            [5, 0],
            [-5, -4],
            [5, -4],
            [-5, 4],
            [5, 4],
            [0, -8],
            [0, 8],
            [-8, 0],
            [8, 0],
            [-7, -6],
            [7, -6],
            [-7, 6],
            [7, 6],
            [10, 0],
            [-10, 0],
            [0, -10],
            [0, 10],
            [10, -4],
            [10, 4],
            [12, 0],
            [-12, 0],
            ...polOffsets.slice(1, 28),
          ];
          for (let i = 0; i < fineFallbackOffsets.length; i++) {
            const [ox, oy] = fineFallbackOffsets[i];
            const cx = baseX + ox * s;
            const cy = baseY + oy * s;
            const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
            const ov = overlapArea(candBox) + (ox * ox + oy * oy) * 0.002 * s * s;
            if (ov >= bestScore) continue;
            if (node._polShape) {
              const [lngC, latC] = this.projector.toGeo(cx, cy);
              if (!MercatorProjector.pointInShape(lngC, latC, node._polShape)) continue;
            }
            bestScore = ov;
            bestX = cx;
            bestY = cy;
            bestBox = candBox;
            if (ov < 0.1 * s * s) break;
          }
        }

        node.dataset.placed = '1';
        const bestXStr = bestX.toFixed(1);
        const bestYStr = bestY.toFixed(1);
        setSvgAttribute(node, 'data-x', bestXStr);
        setSvgAttribute(node, 'data-y', bestYStr);
        applyNodeScale(node, bestXStr, bestYStr);
        occupied.push(bestBox);
        pushPolityBox(bestX, bestY);
      };

      // Tier 1: Domestic polity captions (main, rival, protectorate) settle before cities so state names are never evicted or covered
      for (const node of domesticPolNodes) {
        layoutPolityCaption(node, showPolities);
      }

      const settlementBoxes = [];
      const layoutSettlementLabel = (node, allowCull, maxOverlapRatio = 0.14, polityCullRatio = 0) => {
        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        applyNodeScale(node, cx.toFixed(1), cy.toFixed(1));
        const isPass = node.classList.contains('is-pass');
        if (isPass ? !showCorridors : !showSettlements) return;

        const nameEl = node.querySelector('.name');
        if (!nameEl) return;
        if (pinnedCoords.some(([px, py]) => Math.hypot(cx - px, cy - py) < 4.5)) {
          node.classList.add('is-label-crowded');
          return;
        }
        const tier = node.dataset.tier || '1';
        const isTier2City = tier === '2' && !isPass && !node.classList.contains('is-trace-city');
        const f1 = tier === '0' ? 9.6 : tier === '2' ? 7.6 : tier === 'pass' ? 7.4 : 8.2;
        const wLocal = this._estimateLocalTextWidth(nameEl.textContent, f1, 0.45) + 7;
        const useCityHalo = isTier2City && allowCull;

        const pref = node.dataset.prefAlign || 'r';
        let explicitAlignPenalty = 24.0;
        const dirs = [pref];
        for (const d of ['r', 'l', 'b', 't']) {
          if (!dirs.includes(d)) dirs.push(d);
        }

        const dirSpec = (dir) => {
          if (dir === 'l') {
            return {
              anchor: 'end',
              dx: -5.5,
              dy1: 3.0,
              box: {
                x1: cx - (5.5 + wLocal) * s,
                y1: cy - 5.5 * s,
                x2: cx - 3.5 * s,
                y2: cy + 5.5 * s,
              },
            };
          }
          if (dir === 'b') {
            return {
              anchor: 'middle',
              dx: 0,
              dy1: 10.2,
              box: {
                x1: cx - wLocal * 0.52 * s,
                y1: cy + 2.2 * s,
                x2: cx + wLocal * 0.52 * s,
                y2: cy + 12.5 * s,
              },
            };
          }
          if (dir === 't') {
            return {
              anchor: 'middle',
              dx: 0,
              dy1: -4.8,
              box: {
                x1: cx - wLocal * 0.52 * s,
                y1: cy - 13.5 * s,
                x2: cx + wLocal * 0.52 * s,
                y2: cy - 2.2 * s,
              },
            };
          }
          return {
            anchor: 'start',
            dx: 5.5,
            dy1: 3.0,
            box: {
              x1: cx + 3.5 * s,
              y1: cy - 5.5 * s,
              x2: cx + (5.5 + wLocal) * s,
              y2: cy + 5.5 * s,
            },
          };
        };
        const settlementOverlapRatio = (box) => {
          const bArea = Math.max(1e-4, (box.x2 - box.x1) * (box.y2 - box.y1));
          let ov = 0;
          for (let i = 0; i < settlementBoxes.length; i++) {
            const b = settlementBoxes[i];
            const ox = Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1);
            if (ox <= 0) continue;
            const oy = Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1);
            if (oy > 0) ov += ox * oy;
          }
          return ov / bArea;
        };

        // Let a hand-set label side yield when it collides (>12%) with a domestic polity
        // caption in any language, or (in English) when a capital collides with another city.
        if (
          node.dataset.explicitAlign === '1' &&
          (polityBoxes.length || (this.locale === 'en' && tier === '0' && settlementBoxes.length))
        ) {
          const prefSpec = dirSpec(dirs[0]);
          if (polityBoxes.length && polityOverlapStats(prefSpec.box).maxRatio > 0.12) {
            explicitAlignPenalty = 1.0;
          } else if (this.locale === 'en' && tier === '0' && settlementBoxes.length) {
            let prefOv = 0;
            for (let i = 0; i < settlementBoxes.length; i++) {
              const b = settlementBoxes[i];
              const ox = Math.min(prefSpec.box.x2, b.x2) - Math.max(prefSpec.box.x1, b.x1);
              if (ox <= 0) continue;
              const oy = Math.min(prefSpec.box.y2, b.y2) - Math.max(prefSpec.box.y1, b.y1);
              if (oy > 0) prefOv += ox * oy;
            }
            const prefArea = Math.max(
              1e-4,
              (prefSpec.box.x2 - prefSpec.box.x1) * (prefSpec.box.y2 - prefSpec.box.y1)
            );
            if (prefOv > prefArea * 0.12) {
              explicitAlignPenalty = 1.0;
            }
          }
        }

        if (zoomOnly && node.dataset.chosenDir) {
          const bestDir = node.dataset.chosenDir;
          const best = dirSpec(bestDir);
          const isPrimaryCity = !isTier2City && !isPass;
          const canCull = allowCull || polityCullRatio > 0 || (narrowMobileCull && isPrimaryCity);
          if (canCull && node.classList.contains('is-label-crowded')) {
            if (!((isTier2City && tier2BucketChanged) || (isPrimaryCity && primaryCullBucketChanged))) {
              return;
            }
          } else {
            const zoomOv = overlapArea(best.box) + (useCityHalo ? cityHaloOverlap(best.box) : 0);
            const zoomTol = isTier2City
              ? Math.max(0.05, (best.box.x2 - best.box.x1) * (best.box.y2 - best.box.y1) * maxOverlapRatio)
              : 4.0 * s * s;
            const zoomPolOk = polityCullRatio <= 0 || polityOverlapStats(best.box).maxRatio <= polityCullRatio;
            const zoomSettleOk =
              !(narrowMobileCull && isPrimaryCity) || settlementOverlapRatio(best.box) <= 0.2;
            if (zoomOv <= zoomTol && zoomPolOk && zoomSettleOk) {
              node.classList.remove('is-label-crowded');
              if (node.dataset.appliedDir !== bestDir) {
                node.dataset.appliedDir = bestDir;
                setSvgAttribute(nameEl, 'x', String(best.dx));
                setSvgAttribute(nameEl, 'y', String(best.dy1));
                setSvgAttribute(nameEl, 'text-anchor', best.anchor);
              }
              occupied.push(best.box);
              if (!isPass) {
                settlementBoxes.push(best.box);
                pushCityHalo(best.box, isTier2City ? 1 : 0.45);
              }
              return;
            }
          }
        }

        let best = null;
        let bestDir = null;
        let bestScore = Infinity;
        let bestOverlap = Infinity;
        for (let i = 0; i < dirs.length; i++) {
          const spec = dirSpec(dirs[i]);
          const rawOv = overlapArea(spec.box) + (useCityHalo ? cityHaloOverlap(spec.box) : 0);
          const polOv = polityBoxes.length ? polityOverlapStats(spec.box).area : 0;
          const score =
            rawOv +
            polOv * 2.0 +
            (node.dataset.explicitAlign === '1' ? explicitAlignPenalty : 0.01) * i * s * s;
          if (score < bestScore) {
            bestScore = score;
            bestOverlap = rawOv;
            best = spec;
            bestDir = dirs[i];
            if (score < 0.05 * s * s) break;
          }
        }
        if (bestDir) node.dataset.chosenDir = bestDir;

        const boxArea = Math.max(1e-4, (best.box.x2 - best.box.x1) * (best.box.y2 - best.box.y1));
        const polStats = polityCullRatio > 0 ? polityOverlapStats(best.box) : null;
        const settleRatio =
          narrowMobileCull && !isTier2City && !isPass ? settlementOverlapRatio(best.box) : 0;
        if (
          (allowCull && bestOverlap > boxArea * maxOverlapRatio) ||
          (polStats && polStats.maxRatio > polityCullRatio) ||
          settleRatio > 0.2
        ) {
          node.classList.add('is-label-crowded');
          return;
        }
        node.classList.remove('is-label-crowded');
        if (node.dataset.appliedDir !== bestDir) {
          node.dataset.appliedDir = bestDir;
          setSvgAttribute(nameEl, 'x', String(best.dx));
          setSvgAttribute(nameEl, 'y', String(best.dy1));
          setSvgAttribute(nameEl, 'text-anchor', best.anchor);
        }
        occupied.push(best.box);
        if (!isPass) {
          settlementBoxes.push(best.box);
          pushCityHalo(best.box, isTier2City ? 1 : 0.45);
        }
      };

      // Tier 2a/2b: Capitals and Tier-1 primary cities dodge domestic polity captions (and yield at overview zoom if unavoidable)
      for (const node of settlementNodes) {
        if (node.classList.contains('is-capital')) layoutSettlementLabel(node, false, 0.14, 0.14);
      }
      for (const node of settlementNodes) {
        if (
          !node.classList.contains('is-capital') &&
          !node.classList.contains('is-tier2') &&
          !node.classList.contains('is-pass')
        ) {
          layoutSettlementLabel(node, narrowMobileCull, 0.26, 0.14);
        }
      }
      for (const node of settlementNodes) {
        if (node.classList.contains('is-tier2') || node.classList.contains('is-pass')) continue;
        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        const isCovered =
          showSettlements &&
          showPolities &&
          node.classList.contains('is-label-crowded') &&
          !isNaN(cx) &&
          !isNaN(cy) &&
          pointInPolityBox(cx, cy, 1.5 * s);
        node.classList.toggle('is-polity-covered', isCovered);
      }
      if (showMilestones) {
        this.svg.querySelectorAll('.milestone-pin').forEach((pin) => {
          if (!pin.classList) return;
          const mx = parseFloat(pin.getAttribute('data-x'));
          const my = parseFloat(pin.getAttribute('data-y'));
          const isCovered =
            showPolities &&
            !isNaN(mx) &&
            !isNaN(my) &&
            pointInPolityBox(mx, my, 2.0 * s);
          pin.classList.toggle('is-polity-covered', isCovered);
        });
      }

      // Tier 2c: Historical neighboring polities settle after primary cities
      for (const node of neighborPolNodes) {
        layoutPolityCaption(node, false);
      }
      this._lastPolityTier2State = showTier2;

      // Reserve Tier-2 city dots now so pass/Tier-2 labels avoid them while primary cities and polities are not displaced by minor dots
      for (const node of settlementNodes) {
        if (!node.classList.contains('is-tier2')) continue;
        if (!showSettlements || (!showTier2 && !node.classList.contains('is-trace-city'))) {
          node._dotBox = null;
          continue;
        }
        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        const r = 2.6 * s;
        const dotBox = { x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r };
        node._dotBox = dotBox;
        occupied.push(dotBox);
      }

      // Tier 2b: Modern neighboring country watermarks (dodge ancient polities/cities or hide when same-named historical polity is active)
      const activePolityNames = new Set();
      if (showPolities) {
        for (const pNode of polNodes) {
          if (pNode.dataset && pNode.dataset.polityTitle) {
            activePolityNames.add(pNode.dataset.polityTitle);
          }
        }
      }
      const neighOffsets = [
        [0, 0],
        [0, 15],
        [0, -15],
        [18, 0],
        [-18, 0],
        [15, 13],
        [-15, 13],
        [15, -13],
        [-15, -13],
        [0, 24],
        [0, -24],
        [26, 0],
        [-26, 0],
      ];
      if (this.grpNeighbors && typeof this.grpNeighbors.querySelectorAll === 'function') {
        this.grpNeighbors.querySelectorAll('.neighbor-caption').forEach((node) => {
          const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
          const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
          if (isNaN(baseX) || isNaN(baseY)) return;
          if (showPolities && node.dataset && node.dataset.rawName && activePolityNames.has(node.dataset.rawName)) {
            node.classList.add('is-crowded-hidden');
            return;
          }
          const hw = (this._estimateLocalTextWidth(node.textContent, 8.0, 0.8) * 0.5 + 4) * s;
          const hh = 5.8 * s;
          if (zoomOnly && node.dataset.placed === '1') {
            const lockedX = parseFloat(node.getAttribute('data-x'));
            const lockedY = parseFloat(node.getAttribute('data-y'));
            node.classList.remove('is-crowded-hidden');
            applyNodeScale(node, lockedX.toFixed(1), lockedY.toFixed(1));
            occupied.push({
              x1: lockedX - hw,
              y1: lockedY - hh,
              x2: lockedX + hw,
              y2: lockedY + hh,
            });
            return;
          }
          let bestX = baseX;
          let bestY = baseY;
          let bestBox = { x1: baseX - hw, y1: baseY - hh, x2: baseX + hw, y2: baseY + hh };
          let bestOv = Infinity;
          for (let i = 0; i < neighOffsets.length; i++) {
            const [ox, oy] = neighOffsets[i];
            const cx = baseX + ox * s;
            const cy = baseY + oy * s;
            const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
            const ov = overlapArea(candBox) + (ox * ox + oy * oy) * 0.0004 * s * s;
            if (ov < bestOv) {
              bestOv = ov;
              bestX = cx;
              bestY = cy;
              bestBox = candBox;
              if (ov < 0.05 * s * s) break;
            }
          }
          node.dataset.placed = '1';
          node.classList.remove('is-crowded-hidden');
          const bestXStr = bestX.toFixed(1);
          const bestYStr = bestY.toFixed(1);
          setSvgAttribute(node, 'data-x', bestXStr);
          setSvgAttribute(node, 'data-y', bestYStr);
          applyNodeScale(node, bestXStr, bestYStr);
          occupied.push(bestBox);
        });
      }

      // Tier 2c: Strategic mountain/river passes (controlled by 关河丝路 layer; only visible when zoomed >= passMinZoom or traced)
      for (const node of settlementNodes) {
        if (node.classList.contains('is-pass')) {
          if (showCorridors && (showPasses || node.classList.contains('is-pass-trace'))) {
            layoutSettlementLabel(node, !node.classList.contains('is-pass-trace'), 0.14);
          } else if (!zoomOnly) {
            delete node.dataset.chosenDir;
          }
        }
      }

      // Tier 2d: Focused corridor stop labels (on-demand only when a corridor group is focused)
      if (showCorridors && this.grpCorridorNodes && this.grpCorridorNodes.firstChild) {
        const corrNodeOccupied = [];
        const corrNodeOverlap = (box) => {
          let total = 0;
          for (let i = 0; i < corrNodeOccupied.length; i++) {
            const b = corrNodeOccupied[i];
            const ox = Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1);
            if (ox <= 0) continue;
            const oy = Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1);
            if (oy > 0) total += ox * oy;
          }
          return total;
        };
        this.grpCorridorNodes.querySelectorAll('.corridor-node').forEach((cn) => {
          const cx = parseFloat(cn.getAttribute('data-x'));
          const cy = parseFloat(cn.getAttribute('data-y'));
          if (isNaN(cx) || isNaN(cy)) return;
          const r = (cn.classList.contains('is-hub') ? 4.6 : 3.4) * s;
          const box = { x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r };
          corrNodeOccupied.push(box);
          occupied.push(box);
        });
        const cnOffsets = [
          [0, -10],
          [0, 12],
          [14, 2],
          [-14, 2],
          [12, -9],
          [-12, -9],
          [12, 11],
          [-12, 11],
          [0, -19],
          [0, 21],
        ];
        this.grpCorridorNodes.querySelectorAll('.corridor-node-label').forEach((node) => {
          const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
          const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
          if (isNaN(baseX) || isNaN(baseY)) return;
          const hw = (this._estimateLocalTextWidth(node.textContent, 9.2, 0.5) * 0.5 + 3.2) * s;
          const hh = 5.6 * s;
          if (zoomOnly && node.dataset.placed === '1') {
            const cx = parseFloat(node.getAttribute('data-x'));
            const cy = parseFloat(node.getAttribute('data-y'));
            if (!node.classList.contains('is-crowded-hidden')) {
              applyNodeScale(node, cx.toFixed(1), cy.toFixed(1));
              occupied.push({ x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh });
            }
            return;
          }
          let best = null;
          let bestScore = Infinity;
          for (let i = 0; i < cnOffsets.length; i++) {
            const [ox, oy] = cnOffsets[i];
            const cx = baseX + ox * s;
            const cy = baseY + oy * s;
            const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
            const nodeOv = corrNodeOverlap(candBox);
            const candArea = (candBox.x2 - candBox.x1) * (candBox.y2 - candBox.y1);
            if (nodeOv > candArea * 0.04) continue;
            const bgOv = overlapArea(candBox) + i * 0.8 * s * s;
            if (bgOv < bestScore) {
              bestScore = bgOv;
              best = { cx, cy, candBox };
              if (bgOv <= candArea * 0.04) break;
            }
          }
          node.dataset.placed = '1';
          if (best) {
            const cxStr = best.cx.toFixed(1);
            const cyStr = best.cy.toFixed(1);
            setSvgAttribute(node, 'data-x', cxStr);
            setSvgAttribute(node, 'data-y', cyStr);
            applyNodeScale(node, cxStr, cyStr);
            node.classList.remove('is-crowded-hidden');
            corrNodeOccupied.push(best.candBox);
            occupied.push(best.candBox);
          } else {
            const bxStr = baseX.toFixed(1);
            const byStr = baseY.toFixed(1);
            setSvgAttribute(node, 'data-x', bxStr);
            setSvgAttribute(node, 'data-y', byStr);
            node.classList.add('is-crowded-hidden');
          }
        });
      }

      // Tier 3: Corridor captions (dodge or hide if colliding with city/polity labels)
      const corrOffsets = [
        [0, 0],
        [0, -10],
        [0, 10],
        [-14, 0],
        [14, 0],
        [-12, -9],
        [12, -9],
        [-12, 9],
        [12, 9],
      ];
      this.svg.querySelectorAll('.corridor-caption').forEach((node) => {
        const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
        const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
        if (isNaN(baseX)) return;
        if (!showCorridors) return;
        const corrFontPx = node.classList.contains('is-focused') ? 9.2 : 8.2;
        const hw = (this._estimateLocalTextWidth(node.textContent, corrFontPx, 1.4) * 0.5 + 3.5) * s;
        const hh = 5.4 * s;
        if (zoomOnly && node.dataset.placed === '1') {
          const cx = parseFloat(node.getAttribute('data-x'));
          const cy = parseFloat(node.getAttribute('data-y'));
          if (!node.classList.contains('is-crowded-hidden')) {
            applyNodeScale(node, cx.toFixed(1), cy.toFixed(1));
            occupied.push({ x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh });
          }
          return;
        }
        let placed = false;
        for (let i = 0; i < corrOffsets.length; i++) {
          const [ox, oy] = corrOffsets[i];
          const cx = baseX + ox * s;
          const cy = baseY + oy * s;
          const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
          if (overlapArea(candBox) <= (candBox.x2 - candBox.x1) * (candBox.y2 - candBox.y1) * 0.02) {
            node.dataset.placed = '1';
            const cxStr = cx.toFixed(1);
            const cyStr = cy.toFixed(1);
            setSvgAttribute(node, 'data-x', cxStr);
            setSvgAttribute(node, 'data-y', cyStr);
            applyNodeScale(node, cxStr, cyStr);
            node.classList.remove('is-crowded-hidden');
            occupied.push(candBox);
            placed = true;
            break;
          }
        }
        if (!placed) {
          node.dataset.placed = '1';
          const bxStr = baseX.toFixed(1);
          const byStr = baseY.toFixed(1);
          setSvgAttribute(node, 'data-x', bxStr);
          setSvgAttribute(node, 'data-y', byStr);
          node.classList.add('is-crowded-hidden');
        }
      });

      // Tier 4: First-level macro-region captions (道/州/路/行省) settle before minor prefectures so regional names keep breathing room
      const regOffsets = [
        [0, 0],
        [0, -14],
        [0, 14],
        [-18, 0],
        [18, 0],
        [-16, -12],
        [16, -12],
        [-16, 12],
        [16, 12],
        [0, -24],
        [0, 24],
        [-28, 0],
        [28, 0],
        [-24, -18],
        [24, -18],
        [-24, 18],
        [24, 18],
      ];
      for (const node of regionCaptionNodes) {
        const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
        const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
        if (!showPrefectures) continue;
        const hw = (this._estimateLocalTextWidth(node.textContent, 8.8, 1.8) * 0.5 + 3) * s;
        const hh = 6.2 * s;
        if (zoomOnly && node.dataset.placed === '1') {
          if (!node.classList.contains('is-crowded-hidden')) {
            const cx = parseFloat(node.getAttribute('data-x'));
            const cy = parseFloat(node.getAttribute('data-y'));
            const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
            if (overlapArea(candBox) <= (candBox.x2 - candBox.x1) * (candBox.y2 - candBox.y1) * 0.08) {
              applyNodeScale(node, cx.toFixed(1), cy.toFixed(1));
              occupied.push(candBox);
              continue;
            }
          } else {
            continue;
          }
        }
        let placed = false;
        for (let i = 0; i < regOffsets.length; i++) {
          const [ox, oy] = regOffsets[i];
          const cx = baseX + ox;
          const cy = baseY + oy;
          const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
          if (overlapArea(candBox) > (candBox.x2 - candBox.x1) * (candBox.y2 - candBox.y1) * 0.05) {
            continue;
          }
          if ((ox !== 0 || oy !== 0) && node._regShape) {
            const [lng, lat] = this.projector.toGeo(cx, cy);
            if (!MercatorProjector.pointInShape(lng, lat, node._regShape)) continue;
          }
          node.dataset.placed = '1';
          const cxStr = cx.toFixed(1);
          const cyStr = cy.toFixed(1);
          setSvgAttribute(node, 'data-x', cxStr);
          setSvgAttribute(node, 'data-y', cyStr);
          applyNodeScale(node, cxStr, cyStr);
          node.classList.remove('is-crowded-hidden');
          occupied.push(candBox);
          placed = true;
          break;
        }
        if (!placed) {
          node.dataset.placed = '1';
          const bxStr = baseX.toFixed(1);
          const byStr = baseY.toFixed(1);
          setSvgAttribute(node, 'data-x', bxStr);
          setSvgAttribute(node, 'data-y', byStr);
          node.classList.add('is-crowded-hidden');
        }
      }

      // Tier 5: Tier-2 secondary cities, ordered by historical administrative rank (circuit/province/commandery seats first)
      const tier2Rank = (el) => {
        const rm = (el.dataset && el.dataset.remark) || '';
        if (!rm) return 0;
        if (
          /(道治|路治|行省治|布政使司|省会|巡抚|总督|陪都|行都|留守|大都护府|节度使治所|观察使治所|经略使治所|刺史部|牧治|副省级|经济特区)/.test(
            rm
          )
        ) {
          return 3;
        }
        if (/(治所|首府|节度使|观察使|都督府|都护府|名郡|重镇|门户|锁钥)/.test(rm)) {
          return 2;
        }
        return 1;
      };
      const tier2SettlementNodes = settlementNodes
        .filter((n) => n.classList.contains('is-tier2'))
        .sort((a, b) => tier2Rank(b) - tier2Rank(a));
      for (const node of tier2SettlementNodes) {
        if (showTier2 || node.classList.contains('is-trace-city')) {
          layoutSettlementLabel(node, !node.classList.contains('is-trace-city'), tier2MaxOv);
        } else if (!zoomOnly) {
          delete node.dataset.chosenDir;
        }
      }

      // Tier 6: Mountain-range and boundary-river names share the pass/tier-2 zoom gate and
      // are lowest priority: slide along the ridge/channel tangent to dodge other labels, else hide.
      if (showRivers) {
        const hydroOffsets = [
          [0, 0],
          [14, 0],
          [-14, 0],
          [26, 0],
          [-26, 0],
          [0, -7],
          [0, 7],
          [16, -6],
          [-16, 6],
          [38, 0],
          [-38, 0],
        ];
        const detailHydroNodes = this.grpRivers.querySelectorAll(
          '.hydro-label.is-range, .hydro-label.is-detail-hydro'
        );

        for (const node of detailHydroNodes) {
          if (!showPasses) {
            // Below the gate nothing is "placed": dropping the lock lets the label re-seat
            // itself the moment the user zooms back in, instead of staying hidden.
            node.classList.add('is-crowded-hidden');
            delete node.dataset.placed;
            continue;
          }
          const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
          const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
          if (isNaN(baseX) || isNaN(baseY)) continue;
          const rotStr = node.getAttribute('data-rot') || '0';
          const rad = (parseFloat(rotStr) || 0) * (Math.PI / 180);
          const isRange = node.classList.contains('is-range');
          const isDesert = node.classList.contains('is-desert');
          const hw =
            (this._estimateLocalTextWidth(
              node.textContent,
              isDesert ? 9.0 : isRange ? 7.4 : 6.6,
              isDesert ? 5.5 : isRange ? 2.6 : 1.1
            ) *
              0.5 +
              2.2) *
            s;
          const hh = (isDesert ? 5.6 : isRange ? 4.6 : 4.3) * s;
          const ux = Math.cos(rad);
          const uy = Math.sin(rad);
          const nx = -uy;
          const ny = ux;
          const maxOvArea = 4 * hw * hh * 0.045;

          // Only a visible placement is worth locking across zoom frames; a label that was
          // crowded out keeps retrying, since shrinking text frees room as the user zooms in.
          if (zoomOnly && node.dataset.placed === '1' && !node.classList.contains('is-crowded-hidden')) {
            const cx = parseFloat(node.getAttribute('data-x'));
            const cy = parseFloat(node.getAttribute('data-y'));
            applyNodeScale(node, cx.toFixed(1), cy.toFixed(1), rotStr);
            const boxes = rotatedHydroBoxes(cx, cy, hw, hh, ux, uy);
            for (let k = 0; k < boxes.length; k++) occupied.push(boxes[k]);
            continue;
          }

          let placed = false;
          for (let i = 0; i < hydroOffsets.length; i++) {
            const [along, perp] = hydroOffsets[i];
            const cx = baseX + (along * ux + perp * nx) * s;
            const cy = baseY + (along * uy + perp * ny) * s;
            const boxes = rotatedHydroBoxes(cx, cy, hw, hh, ux, uy);
            let totalOv = 0;
            for (let k = 0; k < boxes.length; k++) {
              totalOv += overlapArea(boxes[k]);
              if (totalOv > maxOvArea) break;
            }
            if (totalOv <= maxOvArea) {
              node.dataset.placed = '1';
              const cxStr = cx.toFixed(1);
              const cyStr = cy.toFixed(1);
              setSvgAttribute(node, 'data-x', cxStr);
              setSvgAttribute(node, 'data-y', cyStr);
              applyNodeScale(node, cxStr, cyStr, rotStr);
              node.classList.remove('is-crowded-hidden');
              for (let k = 0; k < boxes.length; k++) occupied.push(boxes[k]);
              placed = true;
              break;
            }
          }
          if (!placed) {
            delete node.dataset.placed;
            node.classList.add('is-crowded-hidden');
          }
        }
      }

      this.grpProvNames.querySelectorAll('.province-caption').forEach((node) => {
        setSvgAttribute(node, 'font-size', (9.5 * s).toFixed(1));
      });
      this._zoomScaleNodes = scaleNodes;
      this._lastZoomStateKey = zoomStateKey;
      this._lastTier2Bucket = tier2Bucket;
      this._lastPrimaryCullBucket = primaryCullBucket;
      this._lastInvScale = invScale;
      // City names may have moved or appeared: let an open event balloon re-check them.
      if (this.activeMilestone && this.milestoneBalloon && !this.milestoneBalloon.classList.contains('is-hidden')) {
        this.activeMilestone._labelKey = null;
        this._positionMilestoneBalloon();
      }
    }

    _rescaleActivePersonPins(vw, s, zoomOnly = false) {
      if (!this.activePerson || !this.grpJourney) return;
      const svgRect =
        (this.dragState && this.dragState.rect) ||
        (this.pinchState && this.pinchState.rect) ||
        this._cameraViewportRect ||
        (typeof this.svg.getBoundingClientRect === 'function'
          ? this.svg.getBoundingClientRect()
          : null);
      if (svgRect && svgRect.width) this._cameraViewportRect = svgRect;
      const rw = (svgRect && svgRect.width) || vw || 1000;
      const rh = (svgRect && svgRect.height) || rw * 0.7;
      const screenScale = Math.min(rw / this.camera.w, rh / this.camera.h);
      const pinScale = Math.max(s, 0.92 / Math.max(0.12, screenScale));
      this._lastPersonPinScale = pinScale;
      const pinScaleStr = pinScale.toFixed(3);
      const pxPerLocal = pinScale * screenScale;
      const nodes = Array.from(this.grpJourney.querySelectorAll('.journey-node')).sort(
        (a, b) => Number(a.dataset.stopIdx) - Number(b.dataset.stopIdx)
      );
      const pts = nodes.map((n) => ({
        n,
        x: Number(n.getAttribute('data-x')),
        y: Number(n.getAttribute('data-y')),
        ox: Number(n.getAttribute('data-base-ox') || 0),
        oy: Number(n.getAttribute('data-base-oy') || 0),
        isPill: n.classList.contains('is-intersect'),
        isPeerSync: n.classList.contains('is-peer-sync'),
        isBead: n.classList.contains('is-multi-bead'),
      }));
      for (let iter = 0; iter < 12; iter++) {
        for (let i = 0; i < pts.length; i++) {
          if (pts[i].isBead) continue;
          for (let j = i + 1; j < pts.length; j++) {
            if (pts[j].isBead) continue;
            const minSepPx = pts[i].isPill || pts[j].isPill ? 18.5 : 15.8;
            const pxI = pts[i].x * screenScale + pts[i].ox * pxPerLocal;
            const pyI = pts[i].y * screenScale + pts[i].oy * pxPerLocal;
            const pxJ = pts[j].x * screenScale + pts[j].ox * pxPerLocal;
            const pyJ = pts[j].y * screenScale + pts[j].oy * pxPerLocal;
            const dx = pxJ - pxI;
            const dy = pyJ - pyI;
            const dist = Math.hypot(dx, dy);
            if (dist < minSepPx) {
              let ux;
              let uy;
              if (dist < 0.05) {
                ux = 1;
                uy = 0;
              } else {
                ux = dx / dist;
                uy = dy / dist;
              }
              const push = ((minSepPx - dist) * 0.52) / Math.max(0.2, pxPerLocal);
              pts[i].ox -= ux * push;
              pts[i].oy -= uy * push;
              pts[j].ox += ux * push;
              pts[j].oy += uy * push;
            }
          }
        }
      }
      for (const p of pts) {
        setSvgAttribute(p.n, 'transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${pinScaleStr})`);
        setSvgAttribute(p.n, 'data-ox', p.ox.toFixed(2));
        setSvgAttribute(p.n, 'data-oy', p.oy.toFixed(2));
        const shiftEl = p.n.querySelector('.jn-pin-shift');
        if (shiftEl) {
          setSvgAttribute(shiftEl, 'transform', `translate(${p.ox.toFixed(2)},${p.oy.toFixed(2)})`);
        }
      }
      const placedRects = pts
        .filter((p) => !p.n.classList.contains('is-other-era'))
        .map((p) => {
          const isCur = p.n.classList.contains('is-current');
          const rPxY = p.isBead
            ? 3.8 * pxPerLocal
            : p.isPill
              ? (isCur ? 6.5 : 5.6) * pxPerLocal
              : (isCur ? 8.5 : 6.6) * pxPerLocal;
          const rPxX = p.isBead
            ? 3.8 * pxPerLocal
            : p.isPill
              ? (isCur ? 10.6 : 9.4) * pxPerLocal
              : rPxY;
          const cx = p.x * screenScale + p.ox * pxPerLocal;
          const cy = p.y * screenScale + p.oy * pxPerLocal;
          return {
            left: cx - rPxX,
            right: cx + rPxX,
            top: cy - rPxY,
            bottom: cy + rPxY,
          };
        });
      const defaultSlots = [
        { idx: 0, anchor: 'middle', lx: '0', ly: '-12.2', nx: 0, ny: -12.2 },
        { idx: 1, anchor: 'middle', lx: '0', ly: '21.8', nx: 0, ny: 21.8 },
        { idx: 2, anchor: 'start', lx: '11.2', ly: '3.8', nx: 11.2, ny: 3.8 },
        { idx: 3, anchor: 'end', lx: '-11.2', ly: '3.8', nx: -11.2, ny: 3.8 },
      ];
      const pillSlots = [
        { idx: 0, anchor: 'middle', lx: '0', ly: '-9.8', nx: 0, ny: -9.8 },
        { idx: 1, anchor: 'middle', lx: '0', ly: '17.2', nx: 0, ny: 17.2 },
        { idx: 2, anchor: 'start', lx: '11.8', ly: '3.5', nx: 11.8, ny: 3.5 },
        { idx: 3, anchor: 'end', lx: '-11.8', ly: '3.5', nx: -11.8, ny: 3.5 },
      ];
      const curPt = pts.find((item) => item.n.classList.contains('is-current')) || null;
      const labelOrder = pts
        .slice()
        .sort((a, b) => {
          const rank = (item) =>
            item.n.classList.contains('is-current')
              ? 0
              : item.isPill || item.isPeerSync
                ? 1
                : 2;
          return rank(a) - rank(b);
        });
      for (const p of labelOrder) {
        const lbl = p.n.querySelector('.jn-label');
        if (!lbl || lbl.classList.contains('is-hover-only-label')) continue;
        const isCur = p.n.classList.contains('is-current');
        const baseSlots = p.isPill ? pillSlots : defaultSlots;
        let candSlots = baseSlots;
        const prefPos = p.n.dataset && p.n.dataset.labelPos;
        const posSlotIdx = { top: 0, bottom: 1, right: 2, left: 3 }[prefPos];
        if (posSlotIdx !== undefined) {
          candSlots = [
            baseSlots[posSlotIdx],
            ...baseSlots.filter((_, idx) => idx !== posSlotIdx),
          ];
        } else if (
          isCur &&
          !p.isPill &&
          p.n.dataset &&
          p.n.dataset.inDx !== undefined &&
          p.n.dataset.inDy !== undefined
        ) {
          const dx = Number(p.n.dataset.inDx);
          const dy = Number(p.n.dataset.inDy);
          if (Math.hypot(dx, dy) > 4) {
            const orderIdxs =
              Math.abs(dx) > Math.abs(dy) * 1.15
                ? dx > 0
                  ? [2, 0, 1, 3]
                  : [3, 0, 1, 2]
                : dy > 0
                  ? [1, 2, 3, 0]
                  : [0, 2, 3, 1];
            candSlots = orderIdxs.map((idx) => baseSlots[idx]);
          }
        } else if (p.isBead && curPt && curPt !== p) {
          const vx = curPt.x - p.x;
          const vy = curPt.y - p.y;
          const orderIdxs =
            Math.abs(vx) > Math.abs(vy) * 1.15
              ? vx < 0
                ? [2, 0, 1, 3]
                : [3, 0, 1, 2]
              : vy < 0
                ? [1, 2, 3, 0]
                : [0, 2, 3, 1];
          candSlots = orderIdxs.map((idx) => baseSlots[idx]);
        }
        const fontPx = isCur || p.isPill ? 11.2 : 10.2;
        const textW = (this._estimateLocalTextWidth(lbl.textContent, fontPx, 0) + 3.6) * pxPerLocal;
        const textH = (fontPx * 1.18 + 2.4) * pxPerLocal;
        const cx = p.x * screenScale + p.ox * pxPerLocal;
        const cy = p.y * screenScale + p.oy * pxPerLocal;
        const orderedSlots = candSlots;
        let chosenSlot = null;
        let chosenRect = null;
        let leastOverlap = Infinity;
        let fallbackSlot = null;
        let fallbackRect = null;
        for (const sl of orderedSlots) {
          const bx = cx + sl.nx * pxPerLocal;
          const by = cy + sl.ny * pxPerLocal;
          const left =
            sl.anchor === 'start' ? bx : sl.anchor === 'end' ? bx - textW : bx - textW * 0.5;
          const r = {
            left,
            right: left + textW,
            top: by - textH * 0.82,
            bottom: by + textH * 0.18,
          };
          let ovArea = 0;
          for (const o of placedRects) {
            const ox = Math.min(r.right, o.right) - Math.max(r.left, o.left);
            const oy = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
            if (ox > 0 && oy > 0) ovArea += ox * oy;
          }
          if (ovArea === 0) {
            chosenSlot = sl;
            chosenRect = r;
            break;
          }
          if (ovArea < leastOverlap) {
            leastOverlap = ovArea;
            fallbackSlot = sl;
            fallbackRect = r;
          }
        }
        if (!chosenSlot && (isCur || p.isPill || p.isPeerSync)) {
          chosenSlot = fallbackSlot || orderedSlots[0];
          chosenRect = fallbackRect;
        }
        if (chosenSlot) {
          lbl.style.display = '';
          lbl.style.textAnchor = chosenSlot.anchor;
          lbl.dataset.slotIdx = String(chosenSlot.idx);
          setSvgAttribute(lbl, 'text-anchor', chosenSlot.anchor);
          setSvgAttribute(lbl, 'x', chosenSlot.lx);
          setSvgAttribute(lbl, 'y', chosenSlot.ly);
          placedRects.push(chosenRect);
        } else {
          lbl.style.display = 'none';
        }
      }
    }

    _cancelCameraAnimation() {
      this._cameraTarget = null;
      this._cameraTargetIsZoom = false;
      if (this.flyRaf == null) return;
      cancelAnimationFrame(this.flyRaf);
      this.flyRaf = null;
      // Cancellation skips the flight's final frame, including its cleanup.
      if (this.activePerson) this._invalidateTypographyLayout();
      clearTimeout(this._cameraSettleTimer);
      this._cameraSettleTimer = setTimeout(() => this._finishCameraMotion(), 120);
    }

    _animateCameraTo(targetCam, { duration = 650, zoomInput = false } = {}) {
      this._cameraTarget = targetCam;
      this._cameraTargetIsZoom = zoomInput;
      if (
        !this._cameraViewportRect &&
        this.svg &&
        typeof this.svg.getBoundingClientRect === 'function'
      ) {
        this._cameraViewportRect = this._getUnscaledSvgRect();
      }
      const from = { ...this.camera };
      const t0 = performance.now();
      if (this.flyRaf) cancelAnimationFrame(this.flyRaf);
      this._prefetchTerrainForTarget(targetCam, zoomInput);
      const step = (now) => {
        const k = Math.max(0, Math.min(1, (now - t0) / duration));
        const ease = 1 - Math.pow(1 - k, 3);
        const w = from.w + (targetCam.w - from.w) * ease;
        const h = from.h + (targetCam.h - from.h) * ease;
        this.camera = {
          x: from.x + (targetCam.x - from.x) * ease,
          y: from.y + (targetCam.y - from.y) * ease,
          w,
          h,
          zoom: 1000 / w,
        };
        if (k < 1) {
          this.flyRaf = requestAnimationFrame(step);
          this._applyCamera(false);
        } else {
          this.flyRaf = null;
          this._cameraTarget = null;
          this._cameraTargetIsZoom = false;
          if (this.activePerson) this._invalidateTypographyLayout();
          this._applyCamera(true);
        }
      };
      this.flyRaf = requestAnimationFrame(step);
    }

    // Custom Route & AI-Native Public API methods are attached by js/atlas_api.js.

    resetCamera() {
      if (typeof this.clearCustomRoute === 'function') this.clearCustomRoute();
      this._animateCameraTo(this._getDefaultCamera());
    }

    zoomBy(factor, clientX, clientY, animate = true) {
      if (!Number.isFinite(factor) || factor <= 0) return;
      this._recordGestureMove();
      // Repeated key presses accumulate against the pending zoom destination.
      // A navigation flight is interrupted from its current visible camera.
      const cam = (animate && this._cameraTargetIsZoom && this._cameraTarget) || this.camera;
      const [mx, my] =
        clientX !== undefined && clientY !== undefined
          ? this._clientToSvgPoint(clientX, clientY, cam)
          : [cam.x + cam.w * 0.5, cam.y + cam.h * 0.5];
      const nextW = Math.max(50, Math.min(1300, cam.w / factor));
      const k = nextW / cam.w;
      const targetCam = {
        x: mx - (mx - cam.x) * k,
        y: my - (my - cam.y) * k,
        w: nextW,
        h: cam.h * k,
        zoom: 1000 / nextW,
      };
      if (animate && typeof this._animateCameraTo === 'function') {
        this._animateCameraTo(targetCam, { duration: 120, zoomInput: true });
      } else {
        this._cancelCameraAnimation();
        this.camera = targetCam;
        this._applyCamera();
      }
    }

    _panToward(lng, lat) {
      const [tx, ty] = this.projector.toScreen(lng, lat);
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const maxW = isMobile ? 290 : 380;
      const w = Math.min(this.camera.w, maxW);
      const h = w * (this.camera.h / this.camera.w);
      const genCard = this._id('genealogy-card');
      const genOpen = Boolean(genCard && !genCard.classList.contains('is-hidden'));
      const xFrac = !isMobile && genOpen ? 0.38 : 0.5;
      const yFrac = isMobile && genOpen ? 0.21 : 0.45;
      this._animateCameraTo({
        x: tx - w * xFrac,
        y: ty - h * yFrac,
        w,
        h,
      });
    }

    _clientToSvgPoint(clientX, clientY, cam = this.camera) {
      const rect =
        (this.dragState && this.dragState.rect) ||
        (this.pinchState && this.pinchState.rect) ||
        this._cameraViewportRect ||
        this._getUnscaledSvgRect();
      if (!rect || !rect.width || !rect.height) {
        return [cam.x + cam.w * 0.5, cam.y + cam.h * 0.5];
      }
      this._cameraViewportRect = rect;
      const scale = Math.min(rect.width / cam.w, rect.height / cam.h);
      if (!scale || !Number.isFinite(scale)) {
        return [cam.x + cam.w * 0.5, cam.y + cam.h * 0.5];
      }
      const padX = (rect.width - cam.w * scale) * 0.5;
      const padY = (rect.height - cam.h * scale) * 0.5;
      return [
        cam.x + (clientX - rect.left - padX) / scale,
        cam.y + (clientY - rect.top - padY) / scale,
      ];
    }

    // ---------------- Dual-Mode Challenge ----------------
    _stripPromptParenthetical(name) {
      return String(name || '')
        .replace(/（[^）]+）|\([^)]+\)/g, '')
        .trim();
    }

    // Quiz / Dual-Mode Challenge methods are attached by js/atlas_quiz.js.

    // Historical Journeys (青史行迹) methods are lazy-loaded via js/atlas_person.js.

    // Global Quick Search methods are attached by js/atlas_search.js.

    _syncSearchClearBtn() {
      const clearBtn = this._id('act-clear-search');
      const searchInp = this._id('inp-map-search');
      const searchBox = this._id('map-search-box');
      if (!clearBtn || !searchInp) return;
      const hasVal = Boolean(searchInp.value && searchInp.value.trim());
      const isOpen =
        hasVal ||
        (searchBox && searchBox.classList.contains('is-expanded')) ||
        (typeof document !== 'undefined' && document.activeElement === searchInp);
      clearBtn.classList.toggle('is-hidden', !isOpen);
      const lbl = hasVal
        ? this.locale === 'en'
          ? 'Clear search'
          : this._zh('清空搜索')
        : this.locale === 'en'
          ? 'Close search'
          : this._zh('关闭搜索');
      clearBtn.title = lbl;
      clearBtn.setAttribute('aria-label', lbl);
    }

    _syncMobileSearchUi(open) {
      const shell = this._id('atlas-shell');
      const searchBox = this._id('map-search-box');
      if (!shell) return;
      const isNarrow =
        typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 640;
      const active = Boolean(open && isNarrow);
      shell.classList.toggle('is-mobile-search-open', active);
      if (searchBox && searchBox.style) {
        if (active && typeof window !== 'undefined' && window.visualViewport) {
          const maxH = Math.max(160, Math.floor(window.visualViewport.height - 102));
          searchBox.style.setProperty('--mobile-search-list-max-h', `${maxH}px`);
        } else {
          searchBox.style.removeProperty('--mobile-search-list-max-h');
        }
      }
    }

    _cancelSearchInputTimer() {
      if (this._searchInputTimer) {
        clearTimeout(this._searchInputTimer);
        this._searchInputTimer = null;
      }
    }

    _closeQuickSearch() {
      this._cancelSearchInputTimer();
      const searchInp = this._id('inp-map-search');
      const searchList = this._id('map-search-results');
      const searchBox = this._id('map-search-box');
      const compare = this._personCompare;
      if (compare) this._endPersonCompare();
      const wasOpen = Boolean(
        compare || (searchBox && searchBox.classList.contains('is-expanded')) ||
          (searchInp && typeof document !== 'undefined' && document.activeElement === searchInp)
      );
      if (searchList) searchList.classList.add('is-hidden');
      if (searchBox) searchBox.classList.remove('is-expanded');
      if (searchInp) {
        searchInp.placeholder = this._searchPlaceholder(false);
        if (typeof document !== 'undefined' && document.activeElement === searchInp) {
          searchInp.blur();
        }
      }
      this._syncMobileSearchUi(false);
      this._syncSearchClearBtn();
      return wasOpen;
    }

    _scheduleSearchWarmup() {
      if (this._searchWarmupScheduled) return;
      this._searchWarmupScheduled = true;
      const runWarmup = () => {
        if (!this._fullSnapshotsLoaded) this._ensureFullSnapshots();
        if (!this._isLoreDetailLoaded()) this._ensureLoreDetail();
        if (!this._isPersonLoaded()) this._ensurePerson();
        if (this.locale === 'zh-tw' && !this._hasZhHant()) this._ensureZhHant();
        const schedIdx = () => {
          if (!this.searchIndex && typeof this._ensureSearchIndex === 'function') {
            this._ensureSearchIndex();
          }
        };
        if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(schedIdx, { timeout: 500 });
        } else {
          setTimeout(schedIdx, 220);
        }
      };
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(runWarmup, { timeout: 220 });
      } else {
        setTimeout(runWarmup, 120);
      }
    }

    _closeLayersPopover() {
      const layersPopover = this._id('layers-popover');
      const layersBtn = this._id('act-layers-menu');
      if (!layersPopover || layersPopover.classList.contains('is-hidden')) return false;
      layersPopover.classList.add('is-hidden');
      if (layersBtn) {
        layersBtn.classList.remove('is-active');
        layersBtn.setAttribute('aria-expanded', 'false');
      }
      return true;
    }

    _resetMoreCopyUi() {
      if (this._moreCopyTimer) {
        clearTimeout(this._moreCopyTimer);
        this._moreCopyTimer = null;
      }
      const btn = this._id('act-more-copy-link');
      const lbl = this._id('lbl-more-copy-link');
      if (btn) btn.classList.remove('is-copied');
      if (lbl) lbl.textContent = this.locale === 'en' ? 'Copy Share Link' : this._zh('复制当前链接');
    }

    _closeMorePopover() {
      this._moreCopySeq = (this._moreCopySeq || 0) + 1;
      const morePopover = this._id('more-popover');
      const moreBtn = this._id('act-more-menu');
      this._resetMoreCopyUi();
      if (
        !morePopover ||
        morePopover.classList.contains('is-hidden') ||
        !moreBtn ||
        !moreBtn.classList.contains('is-active')
      ) {
        return false;
      }
      morePopover.classList.add('is-hidden');
      moreBtn.classList.remove('is-active');
      moreBtn.setAttribute('aria-expanded', 'false');
      return true;
    }

    _closeLocalePopover() {
      const locPopover = this._id('locale-popover');
      const locBtn = this._id('act-locale-menu');
      if (
        !locPopover ||
        locPopover.classList.contains('is-hidden') ||
        !locBtn ||
        !locBtn.classList.contains('is-active')
      ) {
        return false;
      }
      locPopover.classList.add('is-hidden');
      locBtn.classList.remove('is-active');
      locBtn.setAttribute('aria-expanded', 'false');
      return true;
    }

    // Dismiss the topmost active popover, sheet, or mode one layer at a time.
    _dismissTopOverlay() {
      if (this._closeFeedbackModal && this._closeFeedbackModal()) return true;
      if (this._closeMobileYearEditor && this._closeMobileYearEditor()) return true;
      if (this._closeLocalePopover && this._closeLocalePopover()) return true;
      if (this._closeMorePopover && this._closeMorePopover()) return true;
      if (this._closeLayersPopover()) return true;
      if (this._closeQuickSearch && this._closeQuickSearch()) return true;
      if (this.playing || this.personTimer) {
        this.stopAutoplay();
        return true;
      }
      if (this.mobileChronicleOpen) {
        this.toggleMobileChronicle(false);
        return true;
      }
      const genCard = this._id('genealogy-card');
      const genOpen =
        Boolean(this.activePerson || this.activeTrace) ||
        Boolean(genCard && !genCard.classList.contains('is-hidden'));
      if (genOpen) {
        this.closeGenealogyCard();
        return true;
      }
      if (this.activeCustomRoute) {
        if (typeof this.clearCustomRoute === 'function') this.clearCustomRoute();
        return true;
      }
      if (this.challenge) {
        this.stopChallenge();
        return true;
      }
      if (
        this.activeMilestone &&
        this.milestoneBalloon &&
        !this.milestoneBalloon.classList.contains('is-hidden')
      ) {
        this.closeMilestoneBalloon({ userDismiss: true });
        return true;
      }
      if (this.activePolity) {
        this.closePolity();
        return true;
      }
      if (this.eraFocus) {
        this.clearEraFocus();
        return true;
      }
      if (this.activeCorridorFocus) {
        this.clearCorridorFocus();
        return true;
      }
      return false;
    }

    // ---------------- Event Listeners ----------------
    _attachQuickSearchListeners() {
      const searchInp = this._id('inp-map-search');
      const searchList = this._id('map-search-results');
      let activeSearchIdx = -1;
      let currentResults = [];
      let showcaseIdx = -1;
      let storyShowcaseIdx = -1;
      let isComposingSearch = false;
      let renderedQuery = null;
      this._searchInputTimer = null;
      const selectResult = (item) => {
        if (this._personCompare) this._addPersonComparison(item);
        else this._selectSearchResult(item);
        searchInp.blur();
      };

      const renderSearchDropdown = (opts = null) => {
        this._cancelSearchInputTimer();
        if (!searchInp || !searchList) return;
        const q = searchInp.value.trim();
        const compare = this._personCompare;
        renderedQuery = q;
        this._syncSearchClearBtn();
        const kindLabel = {
          multi_person: this.locale === 'en' ? 'Intersect' : '交汇',
          person: this.locale === 'en' ? 'Figure' : '人物',
          story: this.locale === 'en' ? 'Storyline' : '始末',
          quiz: this.locale === 'en' ? 'Quiz' : '雅集',
          dynasty: this.locale === 'en' ? 'Dynasty' : '朝代',
          polity: this.locale === 'en' ? 'Regime' : '政权',
          era: this.locale === 'en' ? 'Era' : '纪年',
          city: this.locale === 'en' ? 'City' : '古城',
          pass: this.locale === 'en' ? 'Pass' : '雄关',
          gazetteer: this.locale === 'en' ? 'Landmark' : '名胜',
          corridor: this.locale === 'en' ? 'Route' : '古道',
          prefecture: this.locale === 'en' ? 'Prefecture' : '州府',
          region: this.locale === 'en' ? 'Circuit/Prov' : '大区',
          event: this.locale === 'en' ? 'Event' : '史事',
        };
        if (!q && compare) {
          currentResults = [];
          activeSearchIdx = -1;
          const suggestions =
            typeof this._getCompareSuggestions === 'function' ? this._getCompareSuggestions(3) : [];
          searchList.innerHTML = '';
          const li = document.createElement('li');
          if (!suggestions.length) {
            li.innerHTML = `<span class="sr-sub">${escHtml(this._searchPlaceholder(true))}</span>`;
            searchList.appendChild(li);
          } else {
            li.className = 'sr-search-guide sr-compare-guide';
            li.setAttribute('role', 'presentation');
            const chipsWrap = document.createElement('div');
            chipsWrap.className = 'sr-guide-chips';
            const guideLbl = document.createElement('span');
            guideLbl.className = 'sr-guide-label';
            guideLbl.textContent = this.locale === 'en' ? 'Quick add' : this._zh('快捷对比');
            chipsWrap.appendChild(guideLbl);
            for (const sItem of suggestions) {
              const p = sItem.personProfile;
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'sr-chip-btn';
              btn.textContent = this.locale === 'en' ? p.en : this._zh(p.zh);
              btn.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
              });
              btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (this._personCompare === compare) selectResult(sItem);
              });
              chipsWrap.appendChild(btn);
            }
            li.appendChild(chipsWrap);
            searchList.appendChild(li);
          }
          searchList.classList.remove('is-hidden');
          return;
        }
        if (!q) {
          const showcasePool = this._getSearchShowcasePool();
          const storyPool = showcasePool.filter((item) => item.kind === 'story');
          const personPool = showcasePool.filter((item) => item.kind === 'person');
          if (storyPool.length) {
            if (storyShowcaseIdx < 0) {
              storyShowcaseIdx = Math.floor(Math.random() * storyPool.length);
            } else if (opts && opts.advanceShowcase) {
              storyShowcaseIdx = (storyShowcaseIdx + 1) % storyPool.length;
            }
          }
          if (personPool.length) {
            if (showcaseIdx < 0) {
              showcaseIdx = Math.floor(Math.random() * personPool.length);
            } else if (opts && opts.advanceShowcase) {
              showcaseIdx = (showcaseIdx + 1) % personPool.length;
            }
          }
          const sampleItems = [];
          if (storyPool.length) sampleItems.push(storyPool[storyShowcaseIdx % storyPool.length]);
          if (personPool.length) sampleItems.push(personPool[showcaseIdx % personPool.length]);
          currentResults = sampleItems;
          activeSearchIdx = -1;
          searchList.innerHTML = '';

          for (const sampleItem of sampleItems) {
            const li = document.createElement('li');
            li.className = 'sr-showcase-row';
            const mainText = this.locale === 'en' ? sampleItem.titleEn : this._zh(sampleItem.titleZh);
            const subText = this.locale === 'en' ? sampleItem.subEn : this._zh(sampleItem.subZh);
            const tagKind = kindLabel[sampleItem.kind] || kindLabel.person;
            const tagText = `${this.dynastyBadge(sampleItem.dynasty)} · ${this._zh(tagKind)}`;
            const bucket = sampleItem.kind === 'story' ? 'regime' : 'person_era';
            li.innerHTML =
              `<div><span class="sr-main">${escHtml(mainText)}</span>${subText ? `<span class="sr-sub">${escHtml(subText)}</span>` : ''}</div>` +
              `<span class="sr-right-meta"><span class="sr-tag" data-bucket="${bucket}">${escHtml(tagText)}</span></span>`;
            let samplePicked = false;
            const pickSample = (e) => {
              e.preventDefault();
              if (samplePicked) return;
              samplePicked = true;
              setTimeout(() => {
                samplePicked = false;
              }, 250);
              this._cancelSearchInputTimer();
              searchList.classList.add('is-hidden');
              this._selectSearchResult(sampleItem);
              searchInp.blur();
            };
            li.addEventListener('mousedown', pickSample);
            li.addEventListener('click', pickSample);
            searchList.appendChild(li);
          }

          const guideLi = document.createElement('li');
          guideLi.className = 'sr-search-guide';
          guideLi.setAttribute('role', 'presentation');
          const tryLabel = this.locale === 'en' ? 'Try' : '试试搜';
          const sampleQueries = this._getSearchSampleQueries();
          const chipsWrap = document.createElement('div');
          chipsWrap.className = 'sr-guide-chips';
          const guideLbl = document.createElement('span');
          guideLbl.className = 'sr-guide-label';
          guideLbl.textContent = tryLabel;
          chipsWrap.appendChild(guideLbl);
          for (const kw of sampleQueries) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sr-chip-btn';
            btn.textContent = kw;
            btn.addEventListener('mousedown', (e) => {
              e.preventDefault();
              e.stopPropagation();
            });
            btn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              const sb = this._id('map-search-box');
              if (sb) sb.classList.add('is-expanded');
              searchInp.value = kw;
              renderSearchDropdown();
              if (!this._isMobileViewport()) searchInp.focus();
            });
            chipsWrap.appendChild(btn);
          }
          guideLi.appendChild(chipsWrap);

          if (storyPool.length > 1 || personPool.length > 1) {
            const cycleTitle =
              this.locale === 'en' ? 'Shuffle examples' : this._zh('换一批示例');
            const cycleBtn = document.createElement('button');
            cycleBtn.type = 'button';
            cycleBtn.className = 'sr-cycle-btn';
            cycleBtn.title = cycleTitle;
            cycleBtn.setAttribute('aria-label', cycleTitle);
            cycleBtn.innerHTML = SVG_ICONS.refresh;
            cycleBtn.addEventListener('mousedown', (e) => {
              e.preventDefault();
              e.stopPropagation();
            });
            cycleBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (storyPool.length) storyShowcaseIdx = (storyShowcaseIdx + 1) % storyPool.length;
              if (personPool.length) showcaseIdx = (showcaseIdx + 1) % personPool.length;
              renderSearchDropdown();
              if (!this._isMobileViewport()) searchInp.focus();
            });
            guideLi.appendChild(cycleBtn);
          }

          searchList.appendChild(guideLi);
          searchList.classList.remove('is-hidden');
          if (this.locale === 'zh-tw') this._applyZhHantDom(searchList);
          this._scheduleSearchWarmup();
          return;
        }
        const pinyinQuery = this._eventPinyinQuery(q);
        currentResults = this._queryQuickSearch(q, compare?.keys);
        const pendingSearchData = [];
        if (
          !this._hasEnDict() &&
          (this.locale === 'en' || (!isComposingSearch && /[a-z]{2,}/i.test(q)))
        ) {
          pendingSearchData.push(this._ensureEnglishLocale());
        }
        if (!this._isLoreDetailLoaded()) pendingSearchData.push(this._ensureLoreDetail());
        if (!this._isPersonLoaded()) pendingSearchData.push(this._ensurePerson());
        if (/[\u4e00-\u9fff]/.test(q) && !this._hasZhHant()) {
          pendingSearchData.push(this._ensureZhHant());
        }
        if (!compare && !window.ATLAS_EVENT_PINYIN && this._canMatchEventPinyin(pinyinQuery, currentResults.length)) {
          pendingSearchData.push(this._ensureEventPinyin());
        }
        if (pendingSearchData.length) {
          const sigOf = (arr) =>
            arr
              .map((r) =>
                this.locale === 'en'
                  ? `${r.kind}:${r.titleEn}:${r.subEn}`
                  : `${r.kind}:${r.titleZh}:${r.subZh}`
              )
              .join('|');
          const prevSig = sigOf(currentResults);
          Promise.all(pendingSearchData).then(() => {
            if (this._personCompare !== compare || searchList.classList.contains('is-hidden') ||
                searchInp.value.trim() !== q) return;
            const nextResults = this._queryQuickSearch(q, compare?.keys);
            if (sigOf(nextResults) !== prevSig) renderSearchDropdown();
          });
        }
        activeSearchIdx = currentResults.length ? 0 : -1;
        searchList.innerHTML = '';
        if (!currentResults.length) {
          const empty = document.createElement('li');
          const noMatch = compare
            ? (this.locale === 'en' ? 'No other matching person' : this._zh('未找到可添加的人物'))
            : (this.locale === 'en' ? 'No matching place, era, or event' : this._zh('未找到匹配的古今地名、州府、年号或事件'));
          empty.innerHTML = `<span class="sr-sub">${escHtml(noMatch)}</span>`;
          searchList.appendChild(empty);
          searchList.classList.remove('is-hidden');
          return;
        }
        currentResults.forEach((item, idx) => {
          const li = document.createElement('li');
          if (idx === activeSearchIdx) li.classList.add('is-active');
          const prevBucket = idx > 0 ? currentResults[idx - 1].bucket : null;
          if (idx > 0 && item.bucket && prevBucket && item.bucket !== prevBucket) {
            li.classList.add('is-group-start');
          }
          const mainText = this.locale === 'en' ? item.titleEn : this._zh(item.titleZh);
          const subText = this.locale === 'en' ? item.subEn : this._zh(item.subZh);
          const tagText =
            item.personProfile && item.personProfile.isRelic
              ? this.locale === 'en'
                ? 'Warring–5 Dyn · Relic'
                : this._zh('战国—五代 · 国器')
              : item.kind === 'corridor' && item.spanTagZh
                ? `${this._zh(this.locale === 'en' ? item.spanTagEn : item.spanTagZh)} · ${this._zh(kindLabel[item.kind] || '')}`
                : `${this.dynastyBadge(item.dynasty)} · ${this._zh(kindLabel[item.kind] || '')}`;
          const bucketAttr = item.bucket ? ` data-bucket="${escHtml(item.bucket)}"` : '';
          li.innerHTML =
            `<div><span class="sr-main">${escHtml(mainText)}</span>${subText ? `<span class="sr-sub">${escHtml(subText)}</span>` : ''}</div>` +
            `<span class="sr-tag"${bucketAttr}>${escHtml(tagText)}</span>`;
          let itemPicked = false;
          const pickItem = (e) => {
            e.preventDefault();
            if (itemPicked) return;
            itemPicked = true;
            setTimeout(() => {
              itemPicked = false;
            }, 250);
            this._cancelSearchInputTimer();
            searchList.classList.add('is-hidden');
            if (this._personCompare === compare) selectResult(item);
          };
          li.addEventListener('mousedown', pickItem);
          li.addEventListener('click', pickItem);
          searchList.appendChild(li);
        });
        searchList.classList.remove('is-hidden');
      };
      this._renderQuickSearchDropdown = renderSearchDropdown;

      const flushPendingSearch = () => {
        if (!searchInp) return;
        const q = searchInp.value.trim();
        if (this._searchInputTimer || renderedQuery !== q) {
          renderSearchDropdown();
        }
      };

      if (searchInp && searchList) {
        const searchBox = this._id('map-search-box');
        const clearSearchBtn = this._id('act-clear-search');
        const closeTopPopovers = () => {
          this._closeLayersPopover();
          this._closeMorePopover();
          this._closeLocalePopover();
        };
        if (searchBox) {
          searchBox.addEventListener('click', (e) => {
            if (clearSearchBtn && e.target === clearSearchBtn) return;
            if (window.innerWidth <= 640 && !searchBox.classList.contains('is-expanded')) {
              closeTopPopovers();
              searchBox.classList.add('is-expanded');
              searchInp.placeholder = this._searchPlaceholder(true);
              this._syncMobileSearchUi(true);
              this._syncSearchClearBtn();
              if (e.target !== searchInp) searchInp.focus();
            }
          });
        }
        if (clearSearchBtn) {
          clearSearchBtn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
          });
          clearSearchBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._cancelSearchInputTimer();
            if (searchInp.value.trim()) {
              searchInp.value = '';
              renderSearchDropdown();
              if (!this._isMobileViewport()) searchInp.focus();
            } else {
              this._closeQuickSearch();
            }
          });
        }
        searchList.addEventListener(
          'touchmove',
          () => {
            if (document.activeElement === searchInp) searchInp.blur();
          },
          { passive: true }
        );
        searchInp.addEventListener('compositionstart', () => {
          isComposingSearch = true;
        });
        searchInp.addEventListener('compositionend', () => {
          isComposingSearch = false;
          this._cancelSearchInputTimer();
          renderSearchDropdown();
        });
        searchInp.addEventListener('input', (e) => {
          this._syncSearchClearBtn();
          if (isComposingSearch || (e && e.isComposing)) return;
          this._cancelSearchInputTimer();
          if (!searchInp.value.trim()) {
            renderSearchDropdown();
            return;
          }
          this._searchInputTimer = setTimeout(() => {
            this._searchInputTimer = null;
            renderSearchDropdown();
          }, 75);
        });
        searchInp.addEventListener('focus', () => {
          closeTopPopovers();
          const wasHidden = searchList.classList.contains('is-hidden');
          if (searchBox) searchBox.classList.add('is-expanded');
          searchInp.placeholder = this._searchPlaceholder(true);
          this._syncMobileSearchUi(true);
          renderSearchDropdown(wasHidden ? { advanceShowcase: true } : null);
        });
        searchInp.addEventListener('blur', (e) => {
          if (this._personCompare) {
            if (
              e &&
              e.relatedTarget &&
              searchBox &&
              !searchBox.contains(e.relatedTarget) &&
              !e.relatedTarget.closest?.('#act-person-compare')
            ) {
              this._closeQuickSearch();
            }
            return;
          }
          setTimeout(() => {
            if (
              searchBox &&
              !searchInp.value.trim() &&
              searchList.classList.contains('is-hidden')
            ) {
              searchBox.classList.remove('is-expanded');
              searchInp.placeholder = this._searchPlaceholder(false);
              this._syncMobileSearchUi(false);
              this._syncSearchClearBtn();
            }
          }, 180);
        });
        searchInp.addEventListener('keydown', (e) => {
          if (e.isComposing || e.keyCode === 229) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            flushPendingSearch();
            if (!currentResults.length) return;
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            activeSearchIdx = (activeSearchIdx + step + currentResults.length) % currentResults.length;
            Array.from(
              searchList.querySelectorAll('li:not(.sr-section-head):not(.sr-search-guide)')
            ).forEach((el, i) => {
              const active = i === activeSearchIdx;
              el.classList.toggle('is-active', active);
              if (active && typeof el.scrollIntoView === 'function') {
                el.scrollIntoView({ block: 'nearest' });
              }
            });
          } else if (e.key === 'Enter') {
            flushPendingSearch();
            if (!currentResults.length) return;
            e.preventDefault();
            const pick = currentResults[Math.max(0, activeSearchIdx)];
            if (pick) selectResult(pick);
          } else if (e.key === 'Escape') {
            if (this._personCompare) {
              e.preventDefault();
              e.stopPropagation();
              this._closeQuickSearch();
              this._id('act-person-compare')?.focus();
              return;
            }
            this._closeQuickSearch();
          }
        });
        document.addEventListener('pointerdown', (e) => {
          const box = this._id('map-search-box');
          if (box && !box.contains(e.target) && !e.target.closest?.('#act-person-compare')) {
            this._closeQuickSearch();
          }
        });
      }
    }

    _attachListeners() {
      this._attachQuickSearchListeners();

      const chalBtn = this._id('act-challenge');
      if (chalBtn) {
        chalBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeLayersPopover();
          this._closeMorePopover();
          this._closeLocalePopover();
          this._closeQuickSearch();
          if (this.challenge) {
            this.stopChallenge();
          } else {
            this.stopAutoplay();
            if (typeof this.clearCustomRoute === 'function') this.clearCustomRoute();
            this._openChallenge();
          }
        });
      }

      const annotTriggerBtn = this._id('act-annotate');
      if (annotTriggerBtn) {
        annotTriggerBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeLayersPopover();
          this._closeMorePopover();
          this._closeLocalePopover();
          this._closeQuickSearch();
          if (this._annot && this._annot.open && typeof this.closeAnnotateBar === 'function') {
            this.closeAnnotateBar();
          } else {
            this._openAnnotate();
          }
        });
      }

      // Layer popover menu & checkboxes
      const layersBtn = this._id('act-layers-menu');
      const layersPopover = this._id('layers-popover');
      if (layersBtn && layersPopover) {
        layersBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeMorePopover();
          this._closeLocalePopover();
          this._closeQuickSearch();
          const willOpen = layersPopover.classList.contains('is-hidden');
          if (willOpen) {
            if (window.innerWidth > 640) {
              const btnRect = layersBtn.getBoundingClientRect();
              const navRect = this._id('nav-bar').getBoundingClientRect();
              const leftPx = Math.max(
                12,
                Math.min(window.innerWidth - 300, btnRect.left - navRect.left)
              );
              layersPopover.style.left = `${leftPx}px`;
              layersPopover.style.right = 'auto';
            } else {
              layersPopover.style.left = '';
              layersPopover.style.right = '';
            }
            layersPopover.classList.remove('is-hidden');
            layersBtn.classList.add('is-active');
            layersBtn.setAttribute('aria-expanded', 'true');
          } else {
            this._closeLayersPopover();
          }
        });
        document.addEventListener('pointerdown', (e) => {
          if (
            !layersPopover.classList.contains('is-hidden') &&
            !layersPopover.contains(e.target) &&
            !layersBtn.contains(e.target)
          ) {
            this._closeLayersPopover();
          }
        });
      }

      const localeBtn = this._id('act-locale-menu');
      const localePopover = this._id('locale-popover');
      if (localeBtn && localePopover) {
        localeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeLayersPopover();
          this._closeMorePopover();
          this._closeQuickSearch();
          const willOpen = localePopover.classList.contains('is-hidden');
          if (willOpen) {
            const navEl = this._id('nav-bar');
            if (
              typeof localeBtn.getBoundingClientRect === 'function' &&
              navEl &&
              typeof navEl.getBoundingClientRect === 'function'
            ) {
              const btnRect = localeBtn.getBoundingClientRect();
              const navRect = navEl.getBoundingClientRect();
              const rightPx = Math.max(8, Math.round(navRect.right - btnRect.right));
              localePopover.style.right = `${rightPx}px`;
            }
            localePopover.classList.remove('is-hidden');
            localeBtn.classList.add('is-active');
            localeBtn.setAttribute('aria-expanded', 'true');
          } else {
            this._closeLocalePopover();
          }
        });
        localePopover.querySelectorAll('.locale-pop-item').forEach((item) => {
          item.addEventListener('click', (e) => {
            e.stopPropagation();
            const target = item.dataset && item.dataset.locale;
            if (target && target !== this.locale) {
              this.locale = target;
              this._saveStoredLocale(this.locale);
              this._syncUrlLangParam();
              this.applyLocale();
            }
            this._closeLocalePopover();
          });
        });
        document.addEventListener('pointerdown', (e) => {
          if (
            !localePopover.classList.contains('is-hidden') &&
            !localePopover.contains(e.target) &&
            !localeBtn.contains(e.target)
          ) {
            this._closeLocalePopover();
          }
        });
      }

      const moreBtn = this._id('act-more-menu');
      const morePopover = this._id('more-popover');
      if (moreBtn && morePopover) {
        moreBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeLayersPopover();
          this._closeLocalePopover();
          this._closeQuickSearch();
          const willOpen = morePopover.classList.contains('is-hidden');
          if (willOpen) {
            morePopover.classList.remove('is-hidden');
            moreBtn.classList.add('is-active');
            moreBtn.setAttribute('aria-expanded', 'true');
          } else {
            this._closeMorePopover();
          }
        });
        morePopover.addEventListener('click', () => {
          this._closeMorePopover();
        });
        const copyLinkBtn = this._id('act-more-copy-link');
        if (copyLinkBtn) {
          copyLinkBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const curParams =
              typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
            const keepRichQuery = Boolean(
              this.activeCustomRoute ||
                (!this._urlSyncTimer &&
                  !this.playing &&
                  !this.isScrubbing &&
                  !this.activePerson &&
                  !this.activePolity &&
                  curParams &&
                  ((curParams.has('hover') && this._hoveredPrefEl) ||
                    (curParams.has('place') &&
                      (!curParams.has('year') ||
                        this._parseYearList(curParams.get('year')).includes(this.year)))))
            );
            if (!this.challenge && !keepRichQuery && typeof this._writeUrlState === 'function') {
              this._writeUrlState();
            }
            const shareUrl = typeof window !== 'undefined' && window.location ? window.location.href : '';
            const copySeq = (this._moreCopySeq = (this._moreCopySeq || 0) + 1);
            const showResult = (ok) => {
              if (copySeq !== this._moreCopySeq) return;
              if (this._moreCopyTimer) clearTimeout(this._moreCopyTimer);
              const lbl = this._id('lbl-more-copy-link');
              copyLinkBtn.classList.toggle('is-copied', Boolean(ok));
              if (lbl) {
                lbl.textContent = ok
                  ? (this.locale === 'en' ? 'Link Copied' : this._zh('已复制当前链接'))
                  : (this.locale === 'en' ? 'Copy Failed' : this._zh('复制失败，请手动复制地址栏'));
              }
              this._moreCopyTimer = setTimeout(() => {
                this._moreCopyTimer = null;
                if (copySeq !== this._moreCopySeq) return;
                if (ok) this._closeMorePopover();
                else this._resetMoreCopyUi();
              }, ok ? 850 : 1500);
            };
            const legacyCopy = () => {
              if (typeof document === 'undefined' || !document.body || typeof document.execCommand !== 'function') return false;
              const ta = document.createElement('textarea');
              ta.value = shareUrl;
              ta.setAttribute('readonly', '');
              ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
              document.body.appendChild(ta);
              ta.select();
              try { ta.setSelectionRange(0, shareUrl.length); } catch (_) {}
              let ok = false;
              try { ok = document.execCommand('copy'); } catch (_) {}
              ta.remove();
              return ok;
            };
            if (!shareUrl) { showResult(false); return; }
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              navigator.clipboard.writeText(shareUrl).then(() => showResult(true)).catch(() => showResult(legacyCopy()));
            } else {
              showResult(legacyCopy());
            }
          });
        }
        const contactLink = this._id('lnk-more-contact');
        if (contactLink) {
          contactLink.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._closeMorePopover();
            this._openFeedback('comment');
          });
        }
        document.addEventListener('pointerdown', (e) => {
          if (
            !morePopover.classList.contains('is-hidden') &&
            !morePopover.contains(e.target) &&
            !moreBtn.contains(e.target)
          ) {
            this._closeMorePopover();
          }
        });
      }

      const bindToggle = (chkId, grpEl, inv = false) => {
        this._id(chkId).addEventListener('change', (e) => {
          grpEl.classList.toggle('is-hidden', inv ? e.target.checked : !e.target.checked);
          this._rescaleSvgTypography();
        });
      };
      const chkTerrain = this._id('chk-terrain');
      if (chkTerrain) {
        chkTerrain.addEventListener('change', (e) => {
          this.toggleTerrainMode(e.target.checked);
        });
      }
      bindToggle('chk-provinces', this.grpProvinces);
      bindToggle('chk-prov-names', this.grpProvNames);
      this._id('chk-polities').addEventListener('change', (e) => {
        this.grpPolities.classList.toggle('is-hidden', !e.target.checked);
        if (this.grpPolityLabels) {
          this.grpPolityLabels.classList.toggle('is-hidden', !e.target.checked);
        }
        if (this.grpGhostDiff) {
          this.grpGhostDiff.classList.toggle('is-hidden', !e.target.checked);
        }
        this._rescaleSvgTypography();
      });
      this._id('chk-prefectures').addEventListener('change', (e) => {
        this.grpPrefectures.classList.toggle('is-hidden', !e.target.checked);
        if (this.grpRegionLabels) {
          this.grpRegionLabels.classList.toggle('is-hidden', !e.target.checked);
        }
        if (e.target.checked) this._materializeDeferredPrefectures();
        else this._clearHoveredPrefecture();
        this._rescaleSvgTypography();
      });
      this._id('chk-settlements').addEventListener('change', (e) => {
        if (this.challenge) return;
        this.grpSettlements.classList.toggle('is-hidden', !e.target.checked);
        const cur = this.dynasties[this.dynastyIdx];
        if (cur) this._updateMilestoneStates(cur);
        this._rescaleSvgTypography();
      });
      this._id('chk-corridors').addEventListener('change', (e) => {
        this.grpCorridors.classList.toggle('is-hidden', !e.target.checked);
        this.svg.classList.toggle('is-corridors-hidden', !e.target.checked);
        if (!e.target.checked && this.activeCorridorFocus) {
          this.clearCorridorFocus({ renderLegend: false });
        }
        this._rescaleSvgTypography();
        if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      });
      this._id('chk-milestones').addEventListener('change', (e) => {
        if (this.challenge && !this.challenge.answered) {
          e.target.checked = !e.target.checked;
          return;
        }
        const hidden = !e.target.checked;
        this.grpMilestones.classList.toggle('is-hidden', hidden);
        const dock = this._id('scrubber-dock');
        if (dock) dock.classList.toggle('is-milestones-hidden', hidden);
        if (hidden) {
          this.closeMilestoneBalloon();
        } else {
          if (this.dismissedCalloutIds) this.dismissedCalloutIds.clear();
          const cur = this.dynasties[this.dynastyIdx];
          if (cur) this._syncAutoMilestoneBalloon(cur);
        }
        this._syncStepNavTooltips();
        this._rescaleSvgTypography();
      });

      this._id('act-reset-camera').addEventListener('click', () => this.resetCamera());
      const togglePaneBtn = this._id('act-toggle-pane');
      if (togglePaneBtn) {
        togglePaneBtn.addEventListener('click', () => {
          if (this.challenge && this.challenge.variant === 'era' && !this.challenge.answered) return;
          this._paneAutoCollapsed = false;
          if (this._isMobileViewport()) {
            if (this.paneCollapsed) {
              this.paneCollapsed = false;
              const body = this._id('workspace-body');
              if (body) body.classList.remove('is-pane-collapsed');
            }
            this.toggleMobileChronicle();
          } else {
            this.toggleChroniclePane();
          }
        });
      }
      const mobChronBtn = this._id('act-mobile-chronicle');
      if (mobChronBtn) {
        mobChronBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleMobileChronicle();
        });
      }
      const dynBannerBar = this._id('dynasty-banner-bar');
      if (dynBannerBar) {
        dynBannerBar.addEventListener('click', () => {
          if (window.innerWidth <= 900) {
            this.toggleMobileChronicle();
          }
        });
      }
      const mobPeekText = this._id('mobile-peek-text');
      if (mobPeekText) {
        mobPeekText.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this._isMobileViewport() && !this.mobileChronicleOpen) {
            this.toggleMobileChronicle(true);
          }
        });
        mobPeekText.addEventListener('keydown', (e) => {
          if ((e.key === 'Enter' || e.key === ' ') && this._isMobileViewport() && !this.mobileChronicleOpen) {
            e.preventDefault();
            this.toggleMobileChronicle(true);
          }
        });
      }
      const expandGenBtn = this._id('act-expand-genealogy');
      if (expandGenBtn) {
        expandGenBtn.addEventListener('click', () => {
          if (typeof this.toggleGenealogySheetExpand === 'function') this.toggleGenealogySheetExpand();
        });
      }
      this._id('act-close-genealogy').addEventListener('click', () => {
        this.closeGenealogyCard();
      });

      this._id('act-close-challenge').addEventListener('click', () => this.stopChallenge());
      this._id('act-next-round').addEventListener('click', () => {
        if (!this.challenge || this._id('act-next-round').onclick) return;
        if (this.challenge.variant === 'era') {
          if (!this.challenge.answered) {
            if (typeof this._evaluateEraGuess === 'function') this._evaluateEraGuess();
            return;
          }
          this.challenge.index++;
          if (this.challenge.index >= this.challenge.deck.length) {
            if (typeof this._finishEraChallenge === 'function') this._finishEraChallenge();
          } else if (typeof this.presentEraRound === 'function') {
            this.presentEraRound();
          }
          return;
        }
        if (this.challenge.pendingGuess && !this.challenge.answered) {
          this._evaluateLocateClick(
            this.challenge.pendingGuess[0],
            this.challenge.pendingGuess[1]
          );
          return;
        }
        this.challenge.index++;
        if (this.challenge.index >= this.challenge.deck.length) {
          this._finishChallenge();
        } else {
          this.presentChallengeRound();
        }
      });
      const quizMobileCta = this._id('act-quiz-mobile-cta');
      if (quizMobileCta) {
        quizMobileCta.addEventListener('click', () => {
          const nextBtn = this._id('act-next-round');
          if (nextBtn) nextBtn.click();
        });
      }
      const quizMobileAgain = this._id('act-quiz-mobile-again');
      if (quizMobileAgain) {
        quizMobileAgain.addEventListener('click', () => {
          const nextBtn = this._id('act-next-round');
          if (nextBtn) nextBtn.click();
        });
      }
      const quizMobileShare = this._id('act-quiz-mobile-share');
      if (quizMobileShare) {
        quizMobileShare.addEventListener('click', () => {
          const shareBtn = this._id('act-share-quiz');
          if (shareBtn && typeof shareBtn.onclick === 'function') shareBtn.click();
          else if (typeof this._openQuizPoster === 'function') this._openQuizPoster();
        });
      }

      const musicBtn = this._id('act-music');
      if (musicBtn) {
        musicBtn.addEventListener('click', () => this.toggleMusic());
      }
      const musicNextBtn = this._id('act-music-next');
      if (musicNextBtn) {
        musicNextBtn.addEventListener('click', () => this.nextMusicTrack());
      }

      this._id('act-autoplay').addEventListener('click', () => {
        if (this.challenge) return;
        if (this.activePerson) {
          if (typeof this.togglePersonAutoplay === 'function') this.togglePersonAutoplay();
        } else if (this.playing) {
          this.stopAutoplay();
        } else {
          this.startAutoplay();
        }
      });
      const playSpeedBtn = this._id('act-play-speed');
      if (playSpeedBtn) {
        playSpeedBtn.addEventListener('click', () => this.cyclePlaySpeed());
      }
      const narratorBtn = this._id('act-narrator');
      if (narratorBtn) {
        narratorBtn.addEventListener('pointerenter', () => this._ensureNarrator());
        narratorBtn.addEventListener('click', () => {
          if (this.challenge) return;
          if (this._isNarratorLoaded()) {
            this.toggleNarrator();
            return;
          }
          if (this._narratorClickPending) return;
          this._narratorClickPending = true;
          this._ensureNarrator().then((ok) => {
            this._narratorClickPending = false;
            if (ok && !this.challenge && typeof this.toggleNarrator === 'function') this.toggleNarrator();
          });
        });
      }

      this._id('inp-year').addEventListener('change', (e) => {
        if (this.challenge) return;
        const raw = String(e.target.value || '').trim();
        const parsed = raw === '' ? NaN : Number(raw);
        if (!Number.isFinite(parsed)) {
          e.target.value = String(this.year);
          return;
        }
        this.stopAutoplay();
        this.jumpToYear(parsed);
      });
      const stepPrevBtn = this._id('act-step-prev');
      if (stepPrevBtn) {
        stepPrevBtn.addEventListener('click', () => this.stepTimelineNode(-1));
      }
      const stepNextBtn = this._id('act-step-next');
      if (stepNextBtn) {
        stepNextBtn.addEventListener('click', () => this.stepTimelineNode(1));
      }

      const bubble = this._id('scrubber-Bubble');
      if (bubble) bubble.addEventListener('click', (e) => { if (!this.challenge && !this.embed && this._isMobileViewport()) { e.stopPropagation(); this._openMobileYearEditor(); } });

      // Scrubber dragging (smooth continuous scrubbing anywhere on the bar)
      const track = this._id('scrubber-track');
      this._bindScrubberDrag(track);
      this._bindScrubberNavigator();
      // Touching the event callout ends autoplay, like any other input.
      this.milestoneBalloon.addEventListener('pointerdown', () => {
        if (this.playing) this.stopAutoplay();
      });
      track.addEventListener('click', (e) => {
        if (this.challenge) return;
        this._clearQuickSearchInput();
        const bandCell = e.target && e.target.closest && e.target.closest('.band-cell');
        if (bandCell && e.detail === 0 && bandCell.dataset.dynastyIdx !== undefined) {
          const d = this.dynasties[Number(bandCell.dataset.dynastyIdx)];
          if (d) {
            this.stopAutoplay();
            this.jumpToYear(d.focusYear !== undefined ? d.focusYear : d.fromYear);
          }
        }
      });

      const seoDirNav = this._id('seo-atlas-directory');
      if (seoDirNav) {
        seoDirNav.addEventListener('click', (e) => {
          const a = e.target && e.target.closest && e.target.closest('a[href]');
          if (!a) return;
          try {
            const u = new URL(a.href, window.location.href);
            const hasSpaParams =
              u.searchParams.has('journey') ||
              u.searchParams.has('person') ||
              u.searchParams.has('year') ||
              u.searchParams.has('trace') ||
              u.searchParams.has('place');
            if (!hasSpaParams) return;
            e.preventDefault();
            this._clearQuickSearchInput();
            if (u.searchParams.has('person')) {
              const st = u.searchParams.has('stop') ? Number(u.searchParams.get('stop')) : -1;
              this._openPerson(
                u.searchParams.get('person'),
                Number.isNaN(st) ? -1 : st
              );
              return;
            }
            if (u.searchParams.has('journey')) {
              const st = u.searchParams.has('stop') ? Number(u.searchParams.get('stop')) : -1;
              this._openJourney(
                u.searchParams.get('journey'),
                Number.isNaN(st) ? -1 : st
              );
              return;
            }
            if (u.searchParams.has('place')) {
              const locateOpts = {
                year: u.searchParams.has('year') ? u.searchParams.get('year') : undefined,
                place: u.searchParams.get('place') || '',
              };
              if (this._isApiLoaded()) {
                this.locate(locateOpts);
              } else {
                this._ensureApi().then((ok) => {
                  if (ok && this._isApiLoaded()) this.locate(locateOpts);
                });
              }
              return;
            }
            if (u.searchParams.has('year')) {
              this.stopAutoplay();
              this.jumpToYear(Number(u.searchParams.get('year')));
            }
            if (u.searchParams.has('trace')) {
              const parts = u.searchParams.get('trace').split(',').map(Number);
              if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
                this._openGenealogy(parts[0], parts[1]);
              }
            }
          } catch (_) {}
        });
      }

      // Keyboard navigation
      window.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Escape' && this._closeFeedbackModal && this._closeFeedbackModal()) {
          e.preventDefault();
          return;
        }
        const posterModal = this._id('quiz-poster-modal');
        if (posterModal && posterModal.classList && !posterModal.classList.contains('is-hidden')) {
          return;
        }
        if (
          e.target &&
          (e.target.tagName === 'TEXTAREA' || (e.target.closest && e.target.closest('#feedback-modal')))
        ) {
          return;
        }
        if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && e.target.tagName !== 'INPUT') {
          if (!this.challenge && searchInp) {
            e.preventDefault();
            searchInp.focus();
            searchInp.select();
            return;
          }
        }
        if (e.target && e.target.id === 'inp-mobile-year') {
          if (e.key === 'Escape') { e.preventDefault(); this._closeMobileYearEditor(); }
          return;
        }
        if (e.target && e.target.id === 'inp-year') {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (!this.challenge) {
              const raw = String(e.target.value || '').trim();
              const parsed = raw === '' ? NaN : Number(raw);
              if (Number.isFinite(parsed)) {
                this.stopAutoplay();
                this.jumpToYear(parsed);
              } else {
                e.target.value = String(this.year);
              }
            }
            e.target.blur();
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            e.target.blur();
            return;
          }
          if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.metaKey && !e.ctrlKey && !e.altKey) {
            if (this.challenge) return;
            e.preventDefault();
            e.target.blur();
            const dir = e.key === 'ArrowRight' ? 1 : -1;
            if (e.shiftKey && !this.activePerson && !this.activeCustomRoute) {
              this.stopAutoplay();
              this.jumpToYear(this.year + dir * 10);
              return;
            }
            this.stepTimelineNode(dir);
            return;
          }
          return;
        }
        if (e.target.tagName === 'INPUT') return;
        const isInteractiveFocus = Boolean(
          e.target &&
            typeof e.target.closest === 'function' &&
            e.target.closest('button, a, select, [role="button"], [role="menuitem"], [role="menuitemradio"]')
        );
        const isSpaceBlockedByFocus = (() => {
          if (!isInteractiveFocus) return false;
          if (
            e.target.closest(
              'a, select, [role="menuitem"], [role="menuitemradio"], #more-popover, #layers-popover, #locale-popover, #genealogy-card, #challenge-card'
            )
          ) {
            return true;
          }
          try {
            return Boolean(typeof e.target.matches === 'function' && e.target.matches(':focus-visible'));
          } catch (_) {
            return false;
          }
        })();
        if (
          this.challenge &&
          this.challenge.variant === 'era' &&
          (!isInteractiveFocus || e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
          typeof this._handleEraQuizKeydown === 'function' &&
          this._handleEraQuizKeydown(e)
        ) {
          return;
        }
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.metaKey && !e.ctrlKey && !e.altKey) {
          if (this.challenge) return;
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          if (e.shiftKey && !this.activePerson && !this.activeCustomRoute) {
            this.stopAutoplay();
            this.jumpToYear(this.year + dir * 10);
            return;
          }
          this.stepTimelineNode(dir);
        } else if ((e.key === '+' || e.key === '=') && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          this.zoomBy(1.35);
        } else if ((e.key === '-' || e.key === '_') && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          this.zoomBy(1 / 1.35);
        } else if (e.key === 'Home' && !this.challenge) {
          this.jumpToYear(this.minYear);
        } else if (e.key === 'End' && !this.challenge) {
          this.jumpToYear(this.maxYear);
        } else if (
          !isInteractiveFocus &&
          (e.key === ' ' || e.key === 'Enter') &&
          this.challenge &&
          (this.challenge.pendingGuess ||
            this.challenge.answered ||
            Boolean(this._id('act-next-round') && this._id('act-next-round').onclick))
        ) {
          e.preventDefault();
          const nextBtn = this._id('act-next-round');
          if (nextBtn) nextBtn.click();
        } else if (e.key === ' ' && !this.challenge && !isSpaceBlockedByFocus) {
          if (this._annot && this._annot.open && this._annotActiveTool && this._annotActiveTool !== 'pan') {
            return;
          }
          e.preventDefault();
          if (this.activePerson) {
            if (typeof this.togglePersonAutoplay === 'function') this.togglePersonAutoplay();
          } else if (this.playing) {
            this.stopAutoplay();
          } else {
            this.startAutoplay();
          }
        } else if (e.key === 'Escape') {
          this._dismissTopOverlay();
        }
      });

      // SVG Zoom & Pan (Mouse Wheel + Single-Finger Pan + Two-Finger Pinch Zoom)
      const viewportFrame = this._id('viewport-frame') || this.svg;
      viewportFrame.addEventListener(
        'wheel',
        (e) => {
          if (
            e.target &&
            e.target.closest &&
            e.target.closest(
              '#genealogy-card, #journey-card, #milestone-balloon, #map-search-results, #challenge-card, #annotate-bar, #annotate-pin-editor, #annotate-marker-menu'
            )
          ) {
            return;
          }
          e.preventDefault();
          const rawDelta =
            e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 240 : e.deltaY;
          if (!Number.isFinite(rawDelta) || rawDelta === 0) return;
          this._cancelCameraAnimation();
          this._recordGestureMove();
          const [mx, my] = this._clientToSvgPoint(e.clientX, e.clientY);
          // Trackpad pinch is encoded as ctrl+wheel with deltaY = -100*log(scale).
          // Decode pinch directly; ordinary wheel/two-finger scrolling retains
          // its existing sensitivity and per-event limit.
          const delta = e.ctrlKey ? rawDelta : Math.max(-220, Math.min(220, rawDelta));
          const factor = Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.002));
          const nextW = Math.max(50, Math.min(1300, this.camera.w / factor));
          const k = nextW / this.camera.w;
          this.camera = {
            x: mx - (mx - this.camera.x) * k,
            y: my - (my - this.camera.y) * k,
            w: nextW,
            h: this.camera.h * k,
            zoom: 1000 / nextW,
          };
          this._scheduleCameraUpdate();
        },
        { passive: false }
      );

      this.activePointers = new Map();
      this.pinchState = null;
      this.longPressTimer = null;
      this.longPressTriggered = false;
      this.lastTouchTap = null;
      const clearLongPress = () => {
        if (this.longPressTimer) {
          clearTimeout(this.longPressTimer);
          this.longPressTimer = null;
        }
      };

      this.svg.addEventListener('pointerdown', (e) => {
        if (typeof this._onAnnotPointerDown === 'function' && this._onAnnotPointerDown(e)) {
          return;
        }
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        this._hadSvgPointerDown = true;
        this._cancelCameraAnimation();
        this._cancelPendingHover();
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try {
          if (typeof this.svg.setPointerCapture === 'function') this.svg.setPointerCapture(e.pointerId);
        } catch (_) {}

        if (this.activePointers.size === 1) {
          clearLongPress();
          this.longPressTriggered = false;
          this.didPan = false;
          this.pinchState = null;
          this.dragState = {
            startX: e.clientX,
            startY: e.clientY,
            camX: this.camera.x,
            camY: this.camera.y,
            rect: this._cameraViewportRect || this._getUnscaledSvgRect(),
          };
          if (e.pointerType === 'touch' && !this.challenge) {
            const downX = e.clientX;
            const downY = e.clientY;
            this.longPressTimer = setTimeout(() => {
              this.longPressTimer = null;
              if (!this.didPan && this.activePointers.size === 1 && !this.challenge) {
                this.longPressTriggered = true;
                const near = this._findNearestTouchNode(downX, downY, 24);
                if (
                  near.settlementEl &&
                  near.settlementEl.dataset.lng &&
                  near.settlementEl.dataset.lat
                ) {
                  this._openGenealogy(
                    Number(near.settlementEl.dataset.lng),
                    Number(near.settlementEl.dataset.lat)
                  );
                  return;
                }
                const [sx, sy] = this._clientToSvgPoint(downX, downY);
                const [lng, lat] = this.projector.toGeo(sx, sy);
                this._openGenealogy(lng, lat);
              }
            }, 460);
          }
        } else if (this.activePointers.size === 2) {
          clearLongPress();
          this.didPan = true;
          this.dragState = null;
          this.hoverTip.classList.add('is-hidden');
          const pts = Array.from(this.activePointers.values());
          const midX = (pts[0].x + pts[1].x) * 0.5;
          const midY = (pts[0].y + pts[1].y) * 0.5;
          const [svgMidX, svgMidY] = this._clientToSvgPoint(midX, midY);
          this.pinchState = {
            startDist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
            svgMidX,
            svgMidY,
            camX: this.camera.x,
            camY: this.camera.y,
            camW: this.camera.w,
            camH: this.camera.h,
            rect: this._cameraViewportRect || this._getUnscaledSvgRect(),
          };
        }
      });

      this.svg.addEventListener('pointermove', (e) => {
        if (typeof this._onAnnotPointerMove === 'function' && this._onAnnotPointerMove(e)) {
          return;
        }
        if (this.activePointers.has(e.pointerId)) {
          this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (this.activePointers.size === 2 && this.pinchState) {
          this._recordGestureMove();
          this.lastPinchTime = Date.now();
          const pts = Array.from(this.activePointers.values());
          const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          const factor = dist / this.pinchState.startDist;
          const nextW = Math.max(50, Math.min(1300, this.pinchState.camW / factor));
          const k = nextW / this.pinchState.camW;
          const midX = (pts[0].x + pts[1].x) * 0.5;
          const midY = (pts[0].y + pts[1].y) * 0.5;
          const rect = this.pinchState.rect || this.svg.getBoundingClientRect();
          const scale = rect && rect.width && rect.height ? Math.min(rect.width / nextW, rect.height / (this.pinchState.camH * k)) : 0;
          if (!scale) return;
          const padX = (rect.width - nextW * scale) * 0.5;
          const padY = (rect.height - this.pinchState.camH * k * scale) * 0.5;
          this.camera = {
            x: this.pinchState.svgMidX - (midX - rect.left - padX) / scale,
            y: this.pinchState.svgMidY - (midY - rect.top - padY) / scale,
            w: nextW,
            h: this.pinchState.camH * k,
            zoom: 1000 / nextW,
          };
          this._scheduleCameraUpdate();
          return;
        }

        if (!this.dragState) return;
        const dx = e.clientX - this.dragState.startX;
        const dy = e.clientY - this.dragState.startY;
        if (Math.hypot(dx, dy) > 4) {
          clearLongPress();
          this.didPan = true;
          this._recordGestureMove();
          this.svg.classList.add('is-panning');
          if (e.pointerType === 'touch') {
            this.hoverTip.classList.add('is-hidden');
          }
        }
        if (this.didPan) {
          const rect = this.dragState.rect || this.svg.getBoundingClientRect();
          const scale = rect && rect.width && rect.height ? Math.min(rect.width / this.camera.w, rect.height / this.camera.h) : 0;
          if (!scale) return;
          this.camera.x = this.dragState.camX - dx / scale;
          this.camera.y = this.dragState.camY - dy / scale;
          this._scheduleCameraUpdate();
        }
      });

      const inspectPointTooltip = (e) => {
        if (this.challenge && !this.challenge.answered) {
          this.hoverTip.classList.add('is-hidden');
          this.hoverTip.classList.remove('is-interactive');
          return;
        }
        const target = document.elementFromPoint(e.clientX, e.clientY) || e.target;
        if (
          !target ||
          (this.svg && typeof this.svg.contains === 'function' && !this.svg.contains(target)) ||
          target === this.svg ||
          target.id === 'ocean-bg' ||
          target.id === 'terrain-relief-img'
        ) {
          this.hoverTip.classList.add('is-hidden');
          this.hoverTip.classList.remove('is-interactive');
          return;
        }
        const rawStack = document.elementsFromPoint
          ? document.elementsFromPoint(e.clientX, e.clientY)
          : [];
        const stack = rawStack.length ? rawStack : target ? [target] : [];
        const findClosest = (sel) => {
          for (const el of stack) {
            const hit = el && el.closest && el.closest(sel);
            if (hit) return hit;
          }
          return null;
        };
        const journeyNodeEl = findClosest('.journey-node');
        const corridorNodeEl = this.activeCorridorFocus ? findClosest('.corridor-node') : null;
        const settlementNameEl = findClosest('.settlement-node .name');
        const settlementEl = findClosest('.settlement-node');
        const corridorEl = findClosest('.corridor-hit, .corridor-line');
        const milestoneEl = findClosest('.milestone-pin');
        const cur = this.dynasties[this.dynastyIdx];
        const mHit = milestoneEl && cur ? this._resolvePinMilestone(cur, milestoneEl) : null;
        const mHitCoord =
          milestoneEl && milestoneEl.dataset.lng !== undefined && milestoneEl.dataset.lat !== undefined
            ? [Number(milestoneEl.dataset.lng), Number(milestoneEl.dataset.lat)]
            : mHit && mHit.coord;
        const coCity =
          !settlementEl && mHitCoord
            ? this._findCoLocatedSettlement(cur, mHitCoord[0], mHitCoord[1], 28)
            : null;

        if (journeyNodeEl && this.activeCustomRoute) {
          const sIdx = Number(journeyNodeEl.dataset.stopIdx);
          const stop = this.activeCustomRoute[sIdx];
          if (stop) {
            const rawLabel = stop.query || stop.name;
            const isEn = this.locale === 'en';
            const label = isEn ? this.trTerm(rawLabel) : rawLabel;
            const mod =
              stop.modern && stop.modern !== rawLabel
                ? isEn
                  ? ` (Now ${this.trModernCity(stop.modern)})`
                  : `（今${stop.modern}）`
                : '';
            const yr = this.formatYear(stop.year !== undefined ? stop.year : this.year);
            this._showHoverTip(
              e,
              `<b>${sIdx + 1}. ${label}${mod}</b><div class="tt-sub">${yr} · ${
                isEn
                  ? 'Click to jump to this year & trace history'
                  : '点击切换至该年份并查看历代沿革'
              }</div>`
            );
            return;
          }
        } else if (journeyNodeEl && this.activePerson) {
          const sIdx = Number(journeyNodeEl.dataset.stopIdx);
          const ev = this.activePerson.events[sIdx];
          if (ev) {
            const isEn = this.locale === 'en';
            const place = isEn ? ev.siteEn || this.trTerm(ev.siteZh) : ev.siteZh;
            const yr = this.formatYear(ev.year);
            const whoPrefix =
              this.activePerson.isMulti && ev.personZh
                ? `[${isEn ? ev.personEn : ev.personZh} #${ev.personStepNum}] `
                : `${sIdx + 1}. `;
            const intNote =
              this.activePerson.isMulti && ev.intersection
                ? `<div class="tt-sub" style="color:#d97b66;font-weight:700">${
                    ev.intersection.kind === 'same_time'
                      ? isEn
                        ? '✦ Contemporaneous Spacetime Intersection'
                        : '✦ 同代相逢交汇点'
                      : isEn
                        ? '◈ Cross-Era Spacetime Co-location'
                        : '◈ 异代同地交汇点'
                  }</div>`
                : '';
            this._showHoverTip(
              e,
              `<b>${whoPrefix}${yr} · ${place}</b>${intNote}<div class="tt-sub">${
                isEn ? ev.textEn : ev.textZh
              }</div>`
            );
            return;
          }
        } else if (corridorNodeEl) {
          const isEn = this.locale === 'en';
          const nodeName = corridorNodeEl.dataset.name || '';
          const nodeMod = corridorNodeEl.dataset.modern || '';
          const nodeModEn = corridorNodeEl.dataset.modernEn || '';
          const routeTitle = corridorNodeEl.dataset.corrTitle || '';
          const modSuffix = isEn
            ? nodeModEn && nodeModEn !== nodeName
              ? ` (Now ${nodeModEn})`
              : ''
            : nodeMod && nodeMod !== nodeName
              ? `（今${nodeMod}）`
              : '';
          const traceHint = isEn ? 'Click to trace place history' : '点击查看此地历代沿革';
          this._showHoverTip(
            e,
            `<b>${escHtml(nodeName)}${escHtml(modSuffix)}</b><div class="tt-sub">${
              routeTitle ? escHtml(routeTitle) + ' · ' : ''
            }${traceHint}</div>`
          );
          return;
        } else if (milestoneEl && !settlementNameEl && mHit) {
          const eraPart = this.locale === 'en' ? '' : ` · ${this._eventEraLabel(cur, mHit)}`;
          const pinSiteIdx =
            milestoneEl.dataset.siteIdx !== undefined ? Number(milestoneEl.dataset.siteIdx) : -1;
          const alreadyOpen =
            this.activeMilestone &&
            this.activeMilestone.dynastyKey === cur.key &&
            this.activeMilestone.milestone === mHit &&
            (pinSiteIdx < 0 || this.activeMilestone.siteIdx === pinSiteIdx) &&
            !this.milestoneBalloon.classList.contains('is-hidden');
          const hasCity = Boolean(settlementEl || coCity);
          const actionHint = alreadyOpen
            ? this.locale === 'en'
              ? 'Click again to trace place history'
              : '再次点击查看此地历代沿革'
            : hasCity
              ? this.locale === 'en'
                ? 'Click for event · Click city name to trace history'
                : '点击查看事件 · 点击城名查历代沿革'
              : this.uiStr('click_for_detail', '点击查看详情');
          this._showHoverTip(
            e,
            `<b>◆ ${this.formatYear(mHit.year)}${eraPart} · ${this.milestoneHeadline(cur, mHit)}</b><div class="tt-sub">${
              mHit.site ? SVG_ICONS.pin + ' ' + this.milestoneSite(cur, mHit) + ' · ' : ''
            }${actionHint}</div>`
          );
        } else if (settlementEl && settlementEl.classList.contains('is-pass')) {
          const pName = settlementEl.dataset.ancient;
          const pMod = settlementEl.dataset.modern;
          const pRange = settlementEl.dataset.remark;
          const passObj =
            settlementEl.dataset.passKey &&
            (HistoricalAtlasController.STRATEGIC_PASSES || []).find(
              (p) => p.key === settlementEl.dataset.passKey
            );
          const pChoke =
            settlementEl.dataset.chokepoint ||
            (passObj
              ? this.locale === 'en'
                ? passObj.chokepointEn
                : this._zh(passObj.chokepointZh || '')
              : '') ||
            '';
          const badge = this.locale === 'en' ? '[Strategic Pass]' : '【天下名关】';
          const traceHint =
            this.locale === 'en' ? 'Click to view pass history & battles ›' : '点击查看关隘形胜与历代战史 ›';
          const locStr = this.locale === 'en' ? ` (Now ${pMod})` : `（今${pMod}）`;
          this._showHoverTip(
            e,
            `<b>${badge} ${pName}${locStr}</b><div class="tt-sub">${pRange}${pChoke ? ' · ' + pChoke : ''}</div><div class="tt-sub">${traceHint}</div>`
          );
        } else if (settlementEl || coCity) {
          const isModernDyn = Boolean(cur && (cur.key === 'roc' || cur.key === 'prc'));
          const rawAnc = settlementEl
            ? settlementEl.dataset.ancient
            : this._settlementAncient(coCity, this.year);
          const rawMod = settlementEl ? settlementEl.dataset.modern : coCity.modern || '';
          const rawRem = settlementEl ? settlementEl.dataset.remark : coCity.remark || '';
          const anc = isModernDyn ? this.trModernCity(rawAnc) : this.trTerm(rawAnc);
          const mod = this.trModernCity(rawMod);
          const rem = this.trTerm(rawRem);
          const hasDiffMod = Boolean(rawMod && rawMod !== rawAnc);
          const traceHint = this.locale === 'en' ? ' · Click to trace history' : ' · 点击查看历代沿革';
          const sub =
            this.locale === 'en'
              ? `${hasDiffMod ? 'Now ' + mod : 'Same modern name'}${rem ? ' · ' + rem : ''}${traceHint}`
              : `${hasDiffMod ? '今 ' + mod : '古今同名'}${rem ? ' · ' + rem : ''}${traceHint}`;
          this._showHoverTip(
            e,
            `<b>${anc}</b><div class="tt-sub">${sub}</div>`,
            settlementEl ? settlementEl.querySelector('.name') : null
          );
        } else if (corridorEl) {
          const corrGroup = corridorEl.dataset.corrGroup || corridorEl.dataset.corrKind || '';
          const isFocused = Boolean(
            this.activeCorridorFocus && this.activeCorridorFocus.group === corrGroup
          );
          const actionHint = isFocused
            ? this.locale === 'en'
              ? 'Click to exit route focus'
              : '点击退出路线高亮'
            : this.locale === 'en'
              ? 'Click to highlight route & key stops'
              : '点击高亮路线与沿线节点';
          this._showHoverTip(
            e,
            `<b>${escHtml(corridorEl.dataset.corrTitle || '')}</b><div class="tt-sub">${escHtml(
              corridorEl.dataset.corrSummary || ''
            )}</div><div class="tt-sub">${actionHint}</div>`
          );
        } else if (
          target &&
          target.dataset &&
          (target.dataset.prefTitle ||
            target.dataset.polityTitle ||
            target.dataset.provTitle ||
            target.dataset.countryTitle)
        ) {
          const findData = (key) => {
            const hit = stack.find((el) => el.dataset && el.dataset[key]);
            return hit ? hit.dataset : null;
          };
          const pref = findData('prefTitle');
          const pol = findData('polityTitle');
          const prov = findData('provTitle');
          const country = findData('countryTitle');

          let reg = null;
          if (
            pol &&
            pol.polityRole !== 'neighbor' &&
            this.grpPrefectures &&
            !this.grpPrefectures.classList.contains('is-hidden') &&
            this.lastRenderedSnap &&
            Array.isArray(this.lastRenderedSnap.regions) &&
            this.lastRenderedSnap.regions.length
          ) {
            const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
            const [lng, lat] = this.projector.toGeo(sx, sy);
            reg =
              this.lastRenderedSnap.regions.find(
                (r) => r && r.title && r.shape && MercatorProjector.pointInShape(lng, lat, r.shape)
              ) || null;
          }
          const formatAdminLabel = (rawTitle, rawCat) => {
            const name = this.trTerm(rawTitle);
            const isEmigre = rawCat === '侨州' || rawCat === '侨郡';
            return this.locale === 'en'
              ? name + (isEmigre ? ' (Emigre)' : '')
              : name + (rawCat && !name.endsWith(rawCat) ? '（' + rawCat + '）' : '');
          };

          const lines = [];
          if (pref) {
            lines.push(`<b>${formatAdminLabel(pref.prefTitle, pref.prefCategory)}</b>`);
            if (pol) {
              const regSuffix =
                reg && reg.title !== pref.prefTitle
                  ? ` · ${formatAdminLabel(reg.title, reg.category)}`
                  : '';
              lines.push(
                `<div class="tt-sub">${this.uiStr('belongs_to', '属 ')}${this.trTerm(pol.polityTitle)}${regSuffix}</div>`
              );
            }
          } else if (reg) {
            lines.push(`<b>${formatAdminLabel(reg.title, reg.category)}</b>`);
            if (pol) {
              lines.push(
                `<div class="tt-sub">${this.uiStr('belongs_to', '属 ')}${this.trTerm(pol.polityTitle)}</div>`
              );
            }
          } else if (pol) {
            const tag =
              pol.polityRole === 'neighbor'
                ? this.uiStr('tag_neighbor', '（同期周边政权）')
                : pol.polityRole === 'protectorate'
                  ? this.uiStr('tag_prot', '（都护府 / 羁縻）')
                  : this.uiStr('tag_hist', '（历史疆域）');
            lines.push(`<b>${this.trTerm(pol.polityTitle)}</b> <span class="tt-sub">${tag}</span>`);
          }
          if (prov) {
            lines.push(
              `<div class="tt-sub">${this.uiStr('now_prov', '今：')}${this.trTerm(prov.provTitle)}</div>`
            );
          } else if (country) {
            lines.push(
              `<div class="tt-sub">${this.uiStr('now_prov', '今：')}${this.trTerm(country.countryTitle)}</div>`
            );
          }
          if (e.pointerType === 'touch') {
            const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
            const [lng, lat] = this.projector.toGeo(sx, sy);
            const btnLbl = this.locale === 'en' ? 'Trace Place History ›' : '查看此地历代沿革 ›';
            lines.push(
              `<div><button type="button" class="tt-trace-btn" data-lng="${lng.toFixed(3)}" data-lat="${lat.toFixed(3)}">${SVG_ICONS.pin} ${btnLbl}</button></div>`
            );
          }
          this._showHoverTip(e, lines.join(''));
        } else {
          this.hoverTip.classList.add('is-hidden');
          this.hoverTip.classList.remove('is-interactive');
        }
      };

      const endPointer = (e) => {
        if (typeof this._onAnnotPointerUp === 'function' && this._onAnnotPointerUp(e)) {
          return;
        }
        if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
        if (!this.activePointers.has(e.pointerId) && (e.isTrusted || this._hadSvgPointerDown)) {
          return;
        }
        clearLongPress();
        // Preserve the last move even when pointerup/cancel arrives before rAF.
        if (this._camRaf !== null) this._applyCamera();
        this.activePointers.delete(e.pointerId);
        if (this.activePointers.size >= 2) {
          if (this.activePointers.size === 2) {
            const pts = Array.from(this.activePointers.values());
            const midX = (pts[0].x + pts[1].x) * 0.5;
            const midY = (pts[0].y + pts[1].y) * 0.5;
            const [svgMidX, svgMidY] = this._clientToSvgPoint(midX, midY);
            this.pinchState = {
              startDist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
              svgMidX,
              svgMidY,
              camX: this.camera.x,
              camY: this.camera.y,
              camW: this.camera.w,
              camH: this.camera.h,
              rect: this._cameraViewportRect || this._getUnscaledSvgRect(),
            };
          }
          return;
        }
        if (this.activePointers.size < 2) {
          this.pinchState = null;
        }
        if (this.activePointers.size === 1) {
          const rem = Array.from(this.activePointers.values())[0];
          this.dragState = {
            startX: rem.x,
            startY: rem.y,
            camX: this.camera.x,
            camY: this.camera.y,
            rect: this._cameraViewportRect || this._getUnscaledSvgRect(),
          };
          return;
        }
        if (e.type === 'pointercancel' || e.type === 'lostpointercapture') {
          this.longPressTriggered = false;
          this.dragState = null;
          this.svg.classList.remove('is-panning');
          return;
        }
        if (this.longPressTriggered) {
          this.longPressTriggered = false;
          this.dragState = null;
          this.svg.classList.remove('is-panning');
          return;
        }
        const wasPan = this.didPan;
        this.dragState = null;
        this.svg.classList.remove('is-panning');
        if (!wasPan && this.challenge && this.challenge.variant === 'locate' && this._quizChipAt(e.clientX, e.clientY)) {
          const nextBtn = this._id('act-next-round');
          if (nextBtn) nextBtn.click();
        } else if (!wasPan && this.challenge && this.challenge.variant === 'locate' && !this.challenge.answered) {
          if (this.lastPinchTime && Date.now() - this.lastPinchTime < 350) {
            return;
          }
          this._recordGestureClick();
          const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
          const pend = this.challenge.pendingGuess;
          const svgPerPx = this.camera.w / Math.max(1, this.svg.getBoundingClientRect().width);
          const confirmHitPx = e.pointerType === 'touch' ? 20 : 14;
          if (pend && Math.hypot(sx - pend[0], sy - pend[1]) <= confirmHitPx * svgPerPx) {
            // Clicking the pending mark again confirms it.
            this._evaluateLocateClick(pend[0], pend[1]);
          } else {
            this._previewLocatePin(sx, sy);
          }
        } else if (!wasPan && !this.challenge) {
          this._recordGestureClick();
          if (e.pointerType === 'touch') {
            const now = Date.now();
            const hitJourneyPin =
              Boolean(e.target && e.target.closest && e.target.closest('.journey-node')) ||
              Boolean(
                this.activePerson &&
                  typeof this._findNearestPersonPin === 'function' &&
                  this._findNearestPersonPin(e.clientX, e.clientY, 26)
              );
            if (
              !hitJourneyPin &&
              this.lastTouchTap &&
              now - this.lastTouchTap.time <= 340 &&
              Math.hypot(e.clientX - this.lastTouchTap.x, e.clientY - this.lastTouchTap.y) <= 28
            ) {
              this.lastTouchTap = null;
              const near = this._findNearestTouchNode(e.clientX, e.clientY, 24);
              if (
                near.settlementEl &&
                near.settlementEl.dataset.lng &&
                near.settlementEl.dataset.lat
              ) {
                this._openGenealogy(
                  Number(near.settlementEl.dataset.lng),
                  Number(near.settlementEl.dataset.lat)
                );
                return;
              }
              const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
              const [lng, lat] = this.projector.toGeo(sx, sy);
              this._openGenealogy(lng, lat);
              return;
            }
            this.lastTouchTap = hitJourneyPin ? null : { time: now, x: e.clientX, y: e.clientY };
          }

          const hitTarget = document.elementFromPoint(e.clientX, e.clientY) || e.target;
          const rawStack = document.elementsFromPoint
            ? document.elementsFromPoint(e.clientX, e.clientY)
            : [];
          const stack = rawStack.length ? rawStack : hitTarget ? [hitTarget] : [];
          const findClosest = (sel) => {
            for (const el of stack) {
              const hit = el && el.closest && el.closest(sel);
              if (hit) return hit;
            }
            return null;
          };
          let journeyNodeEl = findClosest('.journey-node');
          if (
            !journeyNodeEl &&
            e.pointerType === 'touch' &&
            this.activePerson &&
            typeof this._findNearestPersonPin === 'function'
          ) {
            journeyNodeEl = this._findNearestPersonPin(e.clientX, e.clientY, 26);
          }
          if (journeyNodeEl && journeyNodeEl.dataset.stopIdx !== undefined) {
            this._lastJourneyPinClickTime = Date.now();
            if (this.activeCustomRoute) {
              this.selectCustomRouteStop(Number(journeyNodeEl.dataset.stopIdx), true);
              return;
            }
            if (this.activePerson) {
              if (typeof this._stopPersonAutoplay === 'function') {
                this._stopPersonAutoplay();
              } else if (this.personTimer) {
                clearInterval(this.personTimer);
                this.personTimer = null;
                if (typeof this.silenceNarrator === 'function') this.silenceNarrator();
                this._updateAutoplayUi();
              }
              let targetStopIdx = Number(journeyNodeEl.dataset.stopIdx);
              if (journeyNodeEl.dataset.peerIdxs) {
                const peerList = journeyNodeEl.dataset.peerIdxs
                  .split(',')
                  .filter(Boolean)
                  .map(Number)
                  .filter((n) => !Number.isNaN(n));
                const curPos = peerList.indexOf(this.activePersonEventIdx);
                if (curPos >= 0 && peerList.length > 1) {
                  targetStopIdx = peerList[(curPos + 1) % peerList.length];
                }
              }
              if (typeof this.selectPersonEvent === 'function') {
                this.selectPersonEvent(targetStopIdx, true);
              }
              return;
            }
          }
          const corridorNodeEl = this.activeCorridorFocus ? findClosest('.corridor-node') : null;
          if (corridorNodeEl && corridorNodeEl.dataset.lng && corridorNodeEl.dataset.lat) {
            this._openGenealogy(
              Number(corridorNodeEl.dataset.lng),
              Number(corridorNodeEl.dataset.lat),
              corridorNodeEl.dataset.rawName || corridorNodeEl.dataset.name || null,
              corridorNodeEl.dataset.nameEn ? { labelEn: corridorNodeEl.dataset.nameEn } : {}
            );
            return;
          }
          const settlementNameEl = findClosest('.settlement-node .name');
          let settlementEl = findClosest('.settlement-node');
          let milestoneEl = findClosest('.milestone-pin');
          if (e.pointerType === 'touch' && !settlementEl && !milestoneEl) {
            const near = this._findNearestTouchNode(e.clientX, e.clientY, 22);
            settlementEl = near.settlementEl;
            milestoneEl = near.milestoneEl;
          }
          const cur = this.dynasties[this.dynastyIdx];

          // Clicking the city name text (e.g. "长安"), the onboarding whisper tag, or a city dot without an overlapping unopened event pin -> trace place history
          const milestoneAlreadyAnchored =
            Boolean(milestoneEl && cur) &&
            (() => {
              const pm = this._resolvePinMilestone(cur, milestoneEl);
              const pmIdx = pm ? (cur.milestones || []).indexOf(pm) : -1;
              const pmSite =
                milestoneEl.dataset.siteIdx !== undefined
                  ? Number(milestoneEl.dataset.siteIdx)
                  : undefined;
              return Boolean(
                this.activeMilestone &&
                  this.activeMilestone.dynastyKey === cur.key &&
                  this.activeMilestone.idx === pmIdx &&
                  (pmSite === undefined || this.activeMilestone.siteIdx === pmSite) &&
                  !this.milestoneBalloon.classList.contains('is-hidden')
              );
            })();
          if (
            settlementEl &&
            settlementEl.dataset.lng &&
            settlementEl.dataset.lat &&
            (settlementNameEl ||
              !milestoneEl ||
              (settlementEl.classList.contains('has-trace-hint') && milestoneAlreadyAnchored))
          ) {
            this._openGenealogy(Number(settlementEl.dataset.lng), Number(settlementEl.dataset.lat));
            return;
          }

          // Clicking an event diamond pin (◆) -> open event balloon (or trace place history if balloon is already open)
          if (milestoneEl && cur) {
            const m = this._resolvePinMilestone(cur, milestoneEl);
            const mIdx = m ? (cur.milestones || []).indexOf(m) : -1;
            if (m && m.coord) {
              const pinSiteIdx =
                milestoneEl.dataset.siteIdx !== undefined ? Number(milestoneEl.dataset.siteIdx) : undefined;
              const pinCoord =
                milestoneEl.dataset.lng !== undefined && milestoneEl.dataset.lat !== undefined
                  ? [Number(milestoneEl.dataset.lng), Number(milestoneEl.dataset.lat)]
                  : m.coord;
              const coCity = settlementEl
                ? { coord: [Number(settlementEl.dataset.lng), Number(settlementEl.dataset.lat)] }
                : this._findCoLocatedSettlement(cur, pinCoord[0], pinCoord[1], 28);
              const targetCoord = coCity ? coCity.coord : pinCoord;
              const alreadyOpen =
                this.activeMilestone &&
                this.activeMilestone.dynastyKey === cur.key &&
                this.activeMilestone.idx === mIdx &&
                (pinSiteIdx === undefined || this.activeMilestone.siteIdx === pinSiteIdx) &&
                !this.milestoneBalloon.classList.contains('is-hidden');
              if (alreadyOpen) {
                this._openGenealogy(targetCoord[0], targetCoord[1]);
                return;
              }
              this.stopAutoplay();
              this.jumpToYear(this._clampYearToDynasty(cur, m.year));
              this.openMilestoneBalloon(cur, m, { isAuto: false, siteIdx: pinSiteIdx });
              this._panToward(pinCoord[0], pinCoord[1]);
              if (
                window.innerWidth > 900 &&
                !this._id('genealogy-card').classList.contains('is-hidden')
              ) {
                this._openGenealogy(targetCoord[0], targetCoord[1]);
              }
              return;
            }
          }

          const corridorHitEl = findClosest('.corridor-hit, .corridor-line');
          if (corridorHitEl) {
            const corrGroup =
              corridorHitEl.dataset.corrGroup ||
              this._resolveCorridorGroupForKind(corridorHitEl.dataset.corrKind);
            if (corrGroup) {
              this.toggleCorridorFocus(corrGroup, { fitView: 'auto' });
              return;
            }
          }

          if (this.activeCorridorFocus && e.pointerType !== 'touch') {
            this.clearCorridorFocus();
          }

          if (e.pointerType === 'touch') {
            inspectPointTooltip(e);
          }
        }
      };
      this.svg.addEventListener('pointerup', endPointer);
      this.svg.addEventListener('pointercancel', endPointer);
      this.svg.addEventListener('dblclick', (e) => {
        if (this.challenge) return;
        if (
          (e.target && e.target.closest && e.target.closest('.journey-node')) ||
          (this._lastJourneyPinClickTime && Date.now() - this._lastJourneyPinClickTime < 500)
        ) {
          return;
        }
        if (this._annotActiveTool && this._annotActiveTool !== 'pan') return;
        this._recordGestureClick();
        const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
        const [lng, lat] = this.projector.toGeo(sx, sy);
        this._openGenealogy(lng, lat);
      });

      // Hover tooltips (Desktop pointermove — coalesced to once per animation frame)
      const frame = this._id('viewport-frame');
      frame.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        if (this._annotActiveTool && this._annotActiveTool !== 'pan') {
          this.hoverTip.classList.add('is-hidden');
          this.hoverTip.classList.remove('is-interactive');
          return;
        }
        if (this.dragState || this.pinchState || (this._annot && this._annot.dragging) || this._camRaf != null || this._cameraSettleTimer != null) return;
        this._clearHoveredPrefecture();
        this._pendingHoverEvent = {
          clientX: e.clientX,
          clientY: e.clientY,
          pointerType: e.pointerType,
          target: e.target,
        };
        if (this._hoverRaf != null) return;
        this._hoverRaf = requestAnimationFrame(() => {
          this._hoverRaf = null;
          const ev = this._pendingHoverEvent;
          this._pendingHoverEvent = null;
          if (!ev || this.dragState || this.pinchState || this._camRaf != null || this._cameraSettleTimer != null) {
            return;
          }
          inspectPointTooltip(ev);
        });
      });

      frame.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch') return;
        this._cancelPendingHover();
        this._clearHoveredPrefecture();
        this.hoverTip.classList.add('is-hidden');
      });

      window.addEventListener('resize', () => {
        const vw = window.innerWidth;
        const widthChanged =
          this._lastViewportWidth === undefined || Math.abs(vw - this._lastViewportWidth) > 2;
        if (widthChanged) {
          this._cameraViewportRect = null;
          if (this._lastViewportWidth === undefined || Math.abs(vw - this._lastViewportWidth) > 8) {
            this._rescaleSvgTypography();
            this._syncTogglePaneButton();
          }
          if (
            this.challenge &&
            this.challenge.variant === 'era' &&
            !this.challenge.finished &&
            typeof this._renderEraDock === 'function'
          ) {
            const tierNow =
              typeof this._getEraDockTier === 'function'
                ? this._getEraDockTier()
                : vw <= 640
                  ? 0
                  : 3;
            if (this._eraDockLastTier !== tierNow) {
              this._renderEraDock();
            }
          }
        }
        const srInp = this._id('inp-map-search');
        const srBox = this._id('map-search-box');
        const srExp = Boolean(
          (srInp && typeof document !== 'undefined' && document.activeElement === srInp) ||
            (srBox && srBox.classList.contains('is-expanded'))
        );
        if (srInp) srInp.placeholder = this._searchPlaceholder(srExp);
        if (this._syncMobileSearchUi) this._syncMobileSearchUi(srExp);
        const shell = this._id('atlas-shell');
        if (!widthChanged && shell && shell.classList.contains('is-mobile-search-open')) return;
        this._updateScaleBar();
        this._syncResetCameraUi();
      });
      if (typeof window !== 'undefined' && window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
          const shell = this._id('atlas-shell');
          if (!shell || !shell.classList.contains('is-mobile-search-open')) return;
          this._syncMobileSearchUi(true);
        });
      }
      // The chronicle pane can resize the map without a window resize.
      if (typeof ResizeObserver !== 'undefined') {
        this._cameraResizeObserver = new ResizeObserver(() => {
          if (this._stageWrap && this._stageWrap.style && this._stageWrap.style.transform) {
            this._commitStageTransform();
          }
          this._cameraViewportRect = null;
          this._scrubberRailWidth = 0;
        });
        this._cameraResizeObserver.observe(this.svg);
      }
    }

    _showHoverTip(e, html, avoidEl = null) {
      const rect = this._id('viewport-frame').getBoundingClientRect();
      this.hoverTip.innerHTML = html;
      if (this.locale === 'zh-tw') this._applyZhHantDom(this.hoverTip);
      const traceBtn = this.hoverTip.querySelector('.tt-trace-btn');
      this.hoverTip.classList.toggle('is-interactive', Boolean(traceBtn));
      if (traceBtn) {
        traceBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this._openGenealogy(Number(traceBtn.dataset.lng), Number(traceBtn.dataset.lat));
        });
      }
      this.hoverTip.classList.remove('is-hidden');
      // Measure at a stable origin so the previous position cannot squeeze a
      // newly longer card before its final placement is chosen.
      this.hoverTip.style.left = '8px';
      const { width, height } = this.hoverTip.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      // One spacing for every pointer: 16 px clears the top of a default-size
      // grab hand (its palm sits on the hotspot) without leaving the card
      // detached, and the pointing hand only extends below its fingertip.
      const gap = 16;
      const belowGap = 56;
      const padding = 8;
      // Center above the hovered point; the measured size lets wrapped cards
      // shift or flip at the map edges.
      const preferredLeft = x - width * 0.5;
      // City names can sit above the dot; leave the name readable too.
      const anchorTop = avoidEl ? Math.min(y, avoidEl.getBoundingClientRect().top - rect.top) : y;
      const preferredTop = anchorTop - gap - height >= padding
        ? anchorTop - gap - height : y + belowGap;
      const left = Math.max(padding, Math.min(rect.width - width - padding, preferredLeft));
      const top = Math.max(padding, Math.min(rect.height - height - padding, preferredTop));
      this.hoverTip.style.left = `${left}px`;
      this.hoverTip.style.top = `${top}px`;
    }

    _parseYearList(year) {
      if (year === undefined || year === null || year === '') return [];
      const raw = Array.isArray(year) ? year.join(',') : String(year);
      return raw
        .split(/[,，、;\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => Number(s))
        .filter((n) => !Number.isNaN(n))
        .map((n) => {
          const clamped = Math.max(this.minYear, Math.min(this.maxYear, Math.round(n)));
          return clamped === 0 ? 1 : clamped;
        });
    }

    // Indices of the prefectures that a ?hover= value names. Rules run from strictest to
    // loosest and the first rule that matches anything decides, so an exact name always wins:
    // the English name as displayed; the same name ignoring spacing and punctuation
    // ("Jiangzhou" for "Jiang Zhou"); the name without its administrative suffix ("Yingtian
    // Prefecture" or "Yingtian Pref." for "Yingtian Fu"); then the Chinese name without its
    // suffix ("应天" for "应天府"). Toneless pinyin is ambiguous (绛州 and 江州 are both
    // "Jiang Zhou" in 1102), so several indices can come back; the caller picks by location.
    _matchPrefectureNames(query, zhTitles) {
      const rawQ = String(query || '').trim();
      const q = /[\u4e00-\u9fff]/.test(rawQ) ? this._toHans(rawQ) : rawQ;
      if (!q) return [];
      const bare = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/\s*[（(][^）)]*[）)]\s*$/, '')
          .trim();
      const compact = (s) => bare(s).replace(/['’‘`\-_.\s]+/g, '');
      const stem = (s) =>
        compact(
          bare(s).replace(/\s+(?:prefecture|pref\.?|commandery|circuit|province|fu|zhou|jun)$/, '')
        );
      const zhStem = (s) => String(s || '').replace(/(?:州|府|郡|道|路)$/, '');
      const en = zhTitles.map((zh) => (zh ? this._enDict(zh) : ''));
      const qLower = q.toLowerCase();
      const qCompact = compact(q);
      const qStem = stem(q);
      const qZhStem = zhStem(q);
      const rules = [
        (i) => en[i].toLowerCase() === qLower,
        (i) => qCompact.length >= 2 && compact(en[i]) === qCompact,
        (i) => qStem.length >= 2 && stem(en[i]) === qStem,
        (i) => zhStem(zhTitles[i]) === qZhStem,
      ];
      for (const matches of rules) {
        const hits = [];
        zhTitles.forEach((zh, i) => {
          if (zh && matches(i)) hits.push(i);
        });
        if (hits.length) return hits;
      }
      return [];
    }

    _restoreFromQuery(opts = null) {
      const skipLinkedYearJump = Boolean(opts && opts.skipLinkedYearJump);
      const q = new URLSearchParams(location.search);
      const parseOptNum = (val) => {
        if (val === null || val === undefined) return undefined;
        const s = String(val).trim();
        if (!s) return undefined;
        const n = Number(s);
        return Number.isFinite(n) ? n : undefined;
      };
      if (
        q.has('year') ||
        q.has('place') ||
        (q.has('lng') && q.has('lat')) ||
        q.has('person') ||
        q.has('event') ||
        q.has('journey')
      ) {
        this.lastRenderedSnap = null;
        if (this.grpGhostDiff) this.grpGhostDiff.innerHTML = '';
      }
      // Person/event/journey slugs are ASCII Pinyin keys resolved from lore_core.js;
      // only place, hover, and quick-search queries need the English dictionary for Latin terms.
      const enQueryBag = `${q.get('place') || ''} ${q.get('hover') || ''} ${q.get('q') || ''}`;
      const needsEn = this.locale === 'en' || /[a-z]/i.test(enQueryBag);
      const rawPlaceQ = q.get('place') || '';
      const rawYearQ = q.get('year') || '';
      const rawPersonQ = `${q.get('person') || ''},${q.get('event') || ''},${q.get('journey') || ''}`;
      const isApiReady = this._isApiLoaded();
      const hasUnresolvedCjkPlace =
        isApiReady &&
        /[\u4e00-\u9fff]/.test(rawPlaceQ) &&
        (() => {
          const toks = this._parsePlaceTokens(rawPlaceQ, q.has('year') ? rawYearQ : undefined);
          return (
            !toks.length ||
            toks.some((t) => {
              const r = this.resolvePlace(t.place, t.year);
              return !r || (r.name !== t.place && r.modern !== t.place);
            })
          );
        })();
      const hasUnresolvedCjkYear =
        /[\u4e00-\u9fff]/.test(rawYearQ) && !this._parseYearList(rawYearQ).length;
      const hasUnresolvedCjkPerson =
        /[\u4e00-\u9fff]/.test(rawPersonQ) &&
        rawPersonQ
          .split(/[,，]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .some((tok) => {
            if (!/[\u4e00-\u9fff]/.test(tok)) return false;
            const p = this._resolvePersonProfile(tok);
            return !p || p.zh !== tok;
          });
      const needsHant =
        this.locale === 'zh-tw' ||
        /[\u4e00-\u9fff]/.test(`${q.get('hover') || ''} ${q.get('q') || ''}`) ||
        hasUnresolvedCjkPlace ||
        hasUnresolvedCjkYear ||
        hasUnresolvedCjkPerson;
      const linkedDynastyKeys = [];
      const rawPersonParam = q.has('person') && !q.has('event') ? (q.get('person') || '').trim() : '';
      const hasMultiPerson = /[,，]/.test(rawPersonParam);
      if (
        !q.has('q') &&
        !q.has('polity') &&
        !q.has('trace') &&
        !hasMultiPerson &&
        (!q.has('place') || q.has('year')) &&
        Array.isArray(this.dynasties)
      ) {
        let canUseChunks = true;
        if (q.has('year')) {
          const yList = this._parseYearList(q.get('year') || '');
          if (!yList.length) {
            canUseChunks = false;
          } else {
            for (const y of yList) {
              const d = this.dynasties[this._findDynastyIndex(y)];
              if (d && d.key && !linkedDynastyKeys.includes(d.key)) {
                linkedDynastyKeys.push(d.key);
              }
            }
          }
        }
        const singlePersonOrEvent = q.has('event')
          ? (q.get('event') || '').trim()
          : rawPersonParam;
        if (canUseChunks && singlePersonOrEvent) {
          const prof = this._resolvePersonProfile(singlePersonOrEvent);
          if (prof && prof.dynastyKey) {
            if (!linkedDynastyKeys.includes(prof.dynastyKey)) {
              linkedDynastyKeys.push(prof.dynastyKey);
            }
          } else {
            canUseChunks = false;
          }
        }
        if (!canUseChunks || linkedDynastyKeys.includes('prc')) {
          linkedDynastyKeys.length = 0;
        }
      }
      const afterFullSnapshots = (fn, delayMs = 0, extraOpts = null) => {
        const run = () => setTimeout(fn, delayMs);
        const tasks = [];
        let snapshotsReady = null;
        if (!this._fullSnapshotsLoaded && typeof window !== 'undefined') {
          snapshotsReady =
            linkedDynastyKeys.length > 0 && typeof this._ensureDynastySnapshots === 'function'
              ? Promise.all(linkedDynastyKeys.map((dk) => this._ensureDynastySnapshots(dk)))
              : this._ensureFullSnapshots();
        }
        if (snapshotsReady) tasks.push(snapshotsReady);
        if (!this._isLoreDetailLoaded() && typeof window !== 'undefined') {
          // A plain ?year= link shows nothing from the lore bundle: let the borders download first.
          const bordersFirst =
            snapshotsReady &&
            this._deferredLoadsHeld &&
            !['q', 'person', 'event', 'journey', 'trace', 'hover', 'place', 'lng', 'route'].some(
              (k) => q.has(k)
            );
          tasks.push(bordersFirst ? snapshotsReady.then(() => this._ensureLoreDetail()) : this._ensureLoreDetail());
        }
        if (needsEn && typeof window !== 'undefined' && !this._hasEnDict()) {
          tasks.push(this._ensureEnglishLocale());
        }
        if (needsHant && typeof window !== 'undefined' && !this._hasZhHant()) {
          tasks.push(this._ensureZhHant());
        }
        if (
          typeof window !== 'undefined' &&
          typeof this._isPersonLoaded === 'function' &&
          !this._isPersonLoaded() &&
          (q.has('person') || q.has('event') || q.has('journey') || q.has('q'))
        ) {
          tasks.push(this._ensurePerson());
        }
        if (
          typeof window !== 'undefined' &&
          typeof this._isGenealogyLoaded === 'function' &&
          !this._isGenealogyLoaded() &&
          (q.has('trace') || (extraOpts && extraOpts.ensureApi))
        ) {
          tasks.push(this._ensureGenealogy());
        }
        if (
          extraOpts &&
          extraOpts.ensureApi &&
          typeof window !== 'undefined' &&
          !this._isApiLoaded()
        ) {
          tasks.push(this._ensureApi());
        }
        if (!tasks.length) {
          run();
        } else {
          Promise.all(tasks).then(run);
        }
      };
      if (q.has('q')) {
        const rawQ = (q.get('q') || '').trim();
        if (rawQ) {
          const inp = this._id('inp-map-search');
          if (inp) inp.value = rawQ;
          const pinyinReady = this._canMatchEventPinyin(this._eventPinyinQuery(rawQ))
            ? this._ensureEventPinyin()
            : Promise.resolve();
          afterFullSnapshots(() => {
            pinyinReady.then(() => {
              if (inp && inp.value.trim() !== rawQ) return;
              const hits = this._queryQuickSearch(rawQ);
              if (hits && hits.length) this._selectSearchResult(hits[0]);
            });
          }, 80);
        }
      }
      if (q.has('terrain')) {
        const tv = q.get('terrain');
        this.toggleTerrainMode(tv !== '0' && tv !== 'false');
      }
      let locateDonePromise = null;
      const isValidLngLat = (lo, la) =>
        lo !== undefined && la !== undefined && lo >= -180 && lo <= 180 && la >= -85 && la <= 85;
      const optLng = parseOptNum(q.get('lng'));
      const optLat = parseOptNum(q.get('lat'));
      const optZoom = parseOptNum(q.get('zoom'));
      const hasCoordParams = isValidLngLat(optLng, optLat);
      if (q.has('place') || hasCoordParams) {
        const runLocate = () =>
          Promise.resolve(
            this.locate({
              year: q.has('year') ? q.get('year') : undefined,
              place: q.get('place') || '',
              lng: optLng,
              lat: optLat,
              zoom: optZoom,
            })
          );
        if (this._isApiLoaded()) {
          locateDonePromise = runLocate();
        } else {
          locateDonePromise = this._ensureApi().then((ok) =>
            ok && this._isApiLoaded() ? runLocate() : null
          );
        }
      } else {
        if (q.has('route') && typeof window !== 'undefined' && !this._isApiLoaded()) {
          this._ensureApi();
        }
        let traceParts = null;
        if (q.has('trace')) {
          const rawParts = (q.get('trace') || '').split(',');
          const p0 = parseOptNum(rawParts[0]);
          const p1 = parseOptNum(rawParts[1]);
          if (rawParts.length === 2 && isValidLngLat(p0, p1)) {
            traceParts = [p0, p1];
            this.activeTrace = [p0, p1];
          }
        }
        if (q.has('year')) {
          const rawYr = q.get('year') || '';
          const yList = this._parseYearList(rawYr);
          if (yList.length) {
            if (!skipLinkedYearJump || yList[0] !== this.year) {
              this.jumpToYear(yList[0]);
            }
          } else if (/[\u4e00-\u9fff]/.test(rawYr) && !this._hasZhHant()) {
            this._ensureZhHant().then(() => {
              const retryList = this._parseYearList(rawYr);
              if (retryList.length) this.jumpToYear(retryList[0]);
            });
          }
        }
        if (traceParts) {
          afterFullSnapshots(() => {
            this._openGenealogy(traceParts[0], traceParts[1]);
          });
        }
        if (optZoom !== undefined || q.has('center')) {
          const z = Math.max(1, Math.min(8, optZoom || this.camera.zoom));
          const w = 1000 / z;
          const h = w * this._getViewportAspect();
          let x = this.camera.x + (this.camera.w - w) * 0.5;
          let y = this.camera.y + (this.camera.h - h) * 0.5;
          if (q.has('center')) {
            const cParts = (q.get('center') || '').split(',');
            const lng = parseOptNum(cParts[0]);
            const lat = parseOptNum(cParts[1]);
            if (isValidLngLat(lng, lat)) {
              const [tx, ty] = this.projector.toScreen(lng, lat);
              x = tx - w * 0.5;
              y = ty - h * 0.5;
            }
          }
          this._cancelCameraAnimation();
          this.camera = { x, y, w, h, zoom: z };
          this._applyCamera();
        }
      }
      const isHeadlessInspect =
        typeof navigator !== 'undefined' &&
        (/Headless/i.test(navigator.userAgent || '') || Boolean(navigator.webdriver));
      if (
        (this._isApiLoaded() || isHeadlessInspect) &&
        (q.has('year') ||
          q.has('place') ||
          (q.has('lng') && q.has('lat')) ||
          q.has('person') ||
          q.has('event') ||
          q.has('journey'))
      ) {
        afterFullSnapshots(
          () => {
            if (
              typeof document === 'undefined' ||
              !document.body ||
              !document.createElement ||
              typeof this.inspect !== 'function'
            ) {
              return;
            }
            let node = this._id('atlas-inspect-json');
            if (!node) {
              node = document.createElement('script');
              node.id = 'atlas-inspect-json';
              node.type = 'application/json';
              document.body.appendChild(node);
            }
            node.textContent = JSON.stringify(
              this.inspect({
                year: q.has('year') ? q.get('year') : undefined,
                place: q.get('place') || '',
                lng: optLng,
                lat: optLat,
                zoom: optZoom,
                person: q.get('person') || q.get('event') || q.get('journey') || undefined,
                stop: parseOptNum(q.get('stop')),
              })
            );
          },
          40,
          { ensureApi: true }
        );
      }
      if (q.has('hover')) {
        const targetPref = q.get('hover');
        this.closeMilestoneBalloon();
        const runHover = () => {
          this.closeMilestoneBalloon();
          if (this._deferredPrefectureSnap) {
            const prefChk = this._id('chk-prefectures');
            if (prefChk) prefChk.checked = true;
            if (this.grpPrefectures && this.grpPrefectures.classList) {
              this.grpPrefectures.classList.remove('is-hidden');
            }
            if (this.grpRegionLabels && this.grpRegionLabels.classList) {
              this.grpRegionLabels.classList.remove('is-hidden');
            }
            this._materializeDeferredPrefectures();
            this._rescaleSvgTypography();
          }
          const targetPrefHans = /[\u4e00-\u9fff]/.test(String(targetPref || ''))
            ? this._toHans(targetPref)
            : targetPref;
          let matches = Array.from(
            this.grpPrefectures.querySelectorAll(
              `.prefecture-shape[data-pref-title="${CSS.escape(targetPrefHans)}"]`
            )
          );
          if (!matches.length && targetPrefHans) {
            const shapes = Array.from(this.grpPrefectures.querySelectorAll('.prefecture-shape'));
            matches = this._matchPrefectureNames(
              targetPrefHans,
              shapes.map((node) => (node.dataset && node.dataset.prefTitle) || '')
            ).map((i) => shapes[i]);
          }
          let el = matches[0] || null;
          if (matches.length > 1) {
            // Same name more than once in this year: take the one nearest the linked place.
            const spot =
              q.has('place') && typeof this.resolvePlace === 'function'
                ? this.resolvePlace((q.get('place') || '').split(/[,，]/)[0], this.year)
                : hasCoordParams
                  ? { lng: optLng, lat: optLat }
                  : null;
            if (spot && Number.isFinite(spot.lng) && Number.isFinite(spot.lat)) {
              const [sx, sy] = this.projector.toScreen(spot.lng, spot.lat);
              let bestDist = Infinity;
              for (const node of matches) {
                const box = node.getBBox();
                const dist = Math.hypot(box.x + box.width / 2 - sx, box.y + box.height / 2 - sy);
                if (dist < bestDist) {
                  bestDist = dist;
                  el = node;
                }
              }
            }
          }
          if (el) {
            this._setHoveredPrefecture(el);
            const box = el.getBoundingClientRect();
            const cx = box.left + box.width * 0.55;
            const cy = box.top + box.height * 0.45;
            const cur = this.dynasties[this.dynastyIdx];
            const snapKey = this._resolveSnapKey(cur, this.year);
            const snap = this.snapshots[snapKey] || {};
            const mainPol =
              (snap.polities || []).find((p) => p.role === 'main') || (snap.polities || [])[0];
            let provName = '';
            const stack = document.elementsFromPoint(cx, cy);
            const polEl = stack.find(
              (node) => node.dataset && node.dataset.polityTitle && node.dataset.polityRole !== 'neighbor'
            );
            const resolvedPolTitle = (polEl && polEl.dataset.polityTitle) || (mainPol && mainPol.title) || '';
            const provEl = stack.find((node) => node.dataset && node.dataset.provTitle);
            if (provEl) provName = provEl.dataset.provTitle;
            const pName = this.trTerm(el.dataset.prefTitle);
            const pCat = el.dataset.prefCategory;
            const pEmigre = pCat === '侨州' || pCat === '侨郡';
            const lines = [
              `<b>${
                this.locale === 'en'
                  ? pName + (pEmigre ? ' (Emigre)' : '')
                  : pName + (pCat && !pName.endsWith(pCat) ? '（' + pCat + '）' : '')
              }</b>`,
            ];
            if (resolvedPolTitle) {
              lines.push(
                `<div class="tt-sub">${this.uiStr('belongs_to', '属 ')}${this.trTerm(resolvedPolTitle)}</div>`
              );
            }
            if (provName) {
              lines.push(
                `<div class="tt-sub">${this.uiStr('now_prov', '今：')}${this.trTerm(provName)}</div>`
              );
            }
            this._showHoverTip({ clientX: cx, clientY: cy }, lines.join(''));
          }
        };
        afterFullSnapshots(
          () => {
            if (locateDonePromise) locateDonePromise.then(() => setTimeout(runHover, 0));
            else runHover();
          },
          120,
          { ensureApi: true }
        );
      }
      if (q.has('quiz')) {
        const qv = (q.get('quiz') || '').trim().toLowerCase();
        this._paneAutoCollapsed = true;
        this.toggleChroniclePane(true);
        setTimeout(
          () =>
            this._openChallenge({
              variant: qv === 'era' ? 'era' : 'locate',
              preferCurrentDynasty: q.has('year'),
            }),
          120
        );
      }
      const optStop = parseOptNum(q.get('stop'));
      if (q.has('person')) {
        const rawP = (q.get('person') || '').trim();
        const evIdx = optStop !== undefined ? optStop : -1;
        if (rawP) {
          afterFullSnapshots(() => {
            this._openPerson(rawP, evIdx);
          });
        }
      }
      if (q.has('event')) {
        const rawEv = (q.get('event') || '').trim();
        const evIdx = optStop !== undefined ? optStop : -1;
        if (rawEv) {
          afterFullSnapshots(() => {
            this._openPerson(rawEv, evIdx);
          });
        }
      }
      if (q.has('journey')) {
        const jKey = (q.get('journey') || '').trim();
        const stopIdx = optStop !== undefined ? optStop : -1;
        if (jKey) {
          afterFullSnapshots(() => {
            this._openJourney(jKey, stopIdx);
          });
        }
      }
      if (q.has('polity')) {
        const pKey = (q.get('polity') || '').trim();
        if (pKey) afterFullSnapshots(() => this.openPolityByKey(pKey));
      }
      if (q.has('layers')) {
        setTimeout(() => {
          const btn = this._id('act-layers-menu');
          if (btn) btn.click();
        }, 120);
      }
      if (q.has('mob_chron')) {
        setTimeout(() => this.toggleMobileChronicle(true), 120);
      }
      if (q.has('mob_leg')) {
        setTimeout(() => {
          const btn = this.mapKey && this.mapKey.querySelector('.key-mobile-toggle');
          if (btn) btn.click();
        }, 120);
      }
      this._armUrlSync(
        ['year', 'polity', 'person', 'event', 'journey', 'trace', 'place', 'lng', 'q'].some((k) => q.has(k))
      );
    }

    // Custom route UI, resolvePlace, inspect, locate, and WebMCP registration are lazy-loaded via js/atlas_api.js.
  }

  HistoricalAtlasController._extendPrototype = function (mixin) {
    const src = typeof mixin === 'function' ? mixin.prototype : mixin;
    for (const name of Object.getOwnPropertyNames(src)) {
      if (name === 'constructor') continue;
      const desc = Object.getOwnPropertyDescriptor(src, name);
      if (desc) {
        Object.defineProperty(HistoricalAtlasController.prototype, name, {
          ...desc,
          enumerable: false,
        });
      }
    }
    if (typeof mixin === 'function') {
      for (const sName of Object.getOwnPropertyNames(mixin)) {
        if (sName === 'length' || sName === 'name' || sName === 'prototype') continue;
        const sDesc = Object.getOwnPropertyDescriptor(mixin, sName);
        if (sDesc) {
          Object.defineProperty(HistoricalAtlasController, sName, sDesc);
        }
      }
    }
  };
  HistoricalAtlasController._escHtml = escHtml;
  HistoricalAtlasController._svgIcons = SVG_ICONS;
  HistoricalAtlasController._projectorClass = MercatorProjector;
  HistoricalAtlasController._eraDynastyPrefixes = ERA_DYNASTY_PREFIXES;

  window.MercatorProjector = MercatorProjector;
  window.HistoricalAtlasController = HistoricalAtlasController;
  // Modules such as js/atlas_quiz.js that loaded before this file queue an installer.
  if (Array.isArray(window.__ATLAS_MIXINS)) {
    for (const install of window.__ATLAS_MIXINS.splice(0)) install(HistoricalAtlasController);
  }
  const bootAtlasApp = () => {
    if (window.atlasApp) return;
    const app = new HistoricalAtlasController();
    window.atlasApp = app;
    const callApi = (method, ...args) => {
      if (app._isApiLoaded()) return app[method](...args);
      return app._ensureApi().then((ok) => {
        if (!ok || !app._isApiLoaded()) return null;
        if (method === 'locate') return app.locate(...args);
        const ready = [];
        if (!app._fullSnapshotsLoaded) ready.push(app._ensureFullSnapshots());
        if (!app._isLoreDetailLoaded()) ready.push(app._ensureLoreDetail());
        if (method === 'inspect' && !app._isGenealogyLoaded()) {
          ready.push(app._ensureGenealogy());
        }
        if (method === 'inspect' && args[0] && args[0].person && !app._isPersonLoaded()) {
          ready.push(app._ensurePerson());
        }
        return ready.length
          ? Promise.all(ready).then(() => app[method](...args))
          : app[method](...args);
      });
    };
    window.atlasAPI = {
      locate: (opts) => callApi('locate', opts),
      resolvePlace: (place, year) => callApi('resolvePlace', place, year),
      inspect: (opts) => callApi('inspect', opts),
      openPerson: (who, idx = -1) => app._openPerson(who, idx),
      search: (q) => app._queryQuickSearch(q),
    };
    if (typeof navigator !== 'undefined' && navigator.modelContext) {
      app._ensureApi().then((ok) => {
        if (ok && typeof app._registerWebMcpTools === 'function') {
          app._registerWebMcpTools();
        }
      });
    }
  };
  HistoricalAtlasController._bootOnce = bootAtlasApp;
  window.addEventListener('DOMContentLoaded', bootAtlasApp);
})();
