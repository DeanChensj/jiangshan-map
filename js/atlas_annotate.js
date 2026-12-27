/**
 * Desktop Map Annotation Module (桌面标注 · 画笔与标记)
 * Lazy-loaded on demand when opening the desktop annotation toolbar.
 * Anchors freehand brush strokes, unlabeled markers (sandtable swallowtail flag),
 * and parchment-slip labels in SVG geographic coordinates
 * so annotations stay aligned across zoom, pan, and dynasty switches.
 * Zero external dependencies, XSS-safe DOM creation, no emojis.
 */
(function () {
  'use strict';

  const TERRAIN_ASSET_PATH = 'assets/terrain_relief.webp';
  const EXPORT_SERIF =
    '"Noto Serif SC", "Songti SC", "STSong", "SimSun", "NSimSun", "Noto Serif CJK SC", Georgia, serif';
  const EXPORT_SANS =
    '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const XLINK_NS = 'http://www.w3.org/1999/xlink';
  const exportAssetDataUrlCache = new Map();

  function loadExportAssetDataUrl(href) {
    if (!href || typeof href !== 'string') return Promise.resolve(null);
    if (href.startsWith('data:')) return Promise.resolve(href);
    if (exportAssetDataUrlCache.has(href)) return exportAssetDataUrlCache.get(href);

    const promise = (async () => {
      if (typeof fetch === 'function' && typeof FileReader === 'function') {
        try {
          const res = await fetch(href);
          if (res && res.ok) {
            const rawBlob = await res.blob();
            let blob = rawBlob;
            if (!blob.type || blob.type === 'application/octet-stream') {
              const cleanHref = href.split(/[?#]/)[0].toLowerCase();
              const inferred = cleanHref.endsWith('.webp')
                ? 'image/webp'
                : cleanHref.endsWith('.png')
                  ? 'image/png'
                  : cleanHref.endsWith('.jpg') || cleanHref.endsWith('.jpeg')
                    ? 'image/jpeg'
                    : '';
              if (inferred) blob = new Blob([rawBlob], { type: inferred });
            }
            const dataUrl = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () =>
                resolve(typeof reader.result === 'string' && reader.result.startsWith('data:') ? reader.result : null);
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(blob);
            });
            if (dataUrl) return dataUrl;
          }
        } catch (_) {
          // Fall back to Image -> canvas below (e.g. file:// or custom image loaders).
        }
      }
      if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
      return new Promise((resolve) => {
        const img = new Image();
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          resolve(val);
        };
        const timer = setTimeout(() => finish(null), 3500);
        img.onload = () => {
          clearTimeout(timer);
          try {
            const nw = img.naturalWidth || img.width;
            const nh = img.naturalHeight || img.height;
            if (!nw || !nh) return finish(null);
            const c = document.createElement('canvas');
            c.width = nw;
            c.height = nh;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, nw, nh);
            finish(c.toDataURL('image/png'));
          } catch (_) {
            finish(null);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          finish(null);
        };
        img.src = href;
      });
    })().then((val) => {
      if (!val) exportAssetDataUrlCache.delete(href);
      return val;
    });

    exportAssetDataUrlCache.set(href, promise);
    return promise;
  }

  function collectExportStyles(docLang) {
    if (typeof document === 'undefined' || !document.styleSheets) return '';
    const targetLang = String(docLang || '').toLowerCase();
    const chunks = [];
    const walk = (rules) => {
      if (!rules) return;
      for (const rule of rules) {
        const t = rule.type;
        if (t === 5 || t === 3 || t === 7 || t === 8) continue; // skip @font-face, @import, @keyframes
        if (t === 4) {
          // @media
          const mq = rule.conditionText || (rule.media && rule.media.mediaText) || '';
          let ok = true;
          if (mq && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            try {
              ok = window.matchMedia(mq).matches;
            } catch (_) {
              ok = false;
            }
          }
          if (ok) walk(rule.cssRules);
          continue;
        }
        let css = rule.cssText;
        if (!css) continue;
        // Rewrite #viewport-frame prefix onto the cloned #atlas-svg root so active
        // state/focus/legend/annotation styles evaluate identically inside SVG-as-Image.
        if (css.indexOf('#viewport-frame') >= 0) {
          css = css.replace(/#viewport-frame\b/g, '#atlas-svg');
        }
        if (css.indexOf('html[lang=') >= 0) {
          let matchedLang = false;
          css = css.replace(/html\[lang=["']?([^"'\]]+)["']?\]/gi, (_, lang) => {
            if (targetLang && lang.toLowerCase() === targetLang) {
              matchedLang = true;
              return '#atlas-svg';
            }
            return '.__export-skip-lang__';
          });
          if (!matchedLang) continue;
          css = css.replace(/#atlas-svg\s+#atlas-svg\b/g, '#atlas-svg');
        }
        chunks.push(css);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch (_) {
        // Ignore cross-origin sheets.
      }
    }
    return chunks.join('\n');
  }

  function loadSvgAsImage(svgText) {
    return new Promise((resolve, reject) => {
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof Image === 'undefined') {
        reject(new Error('SVG rasterization unavailable'));
        return;
      }
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      const cleanup = () => {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {}
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('SVG rasterization timed out'));
      }, 6000);
      img.onload = () => {
        clearTimeout(timer);
        if (typeof img.decode === 'function') {
          img.decode().then(
            () => {
              cleanup();
              resolve(img);
            },
            () => {
              cleanup();
              resolve(img);
            }
          );
        } else {
          cleanup();
          resolve(img);
        }
      };
      img.onerror = (err) => {
        clearTimeout(timer);
        cleanup();
        reject(err || new Error('SVG rasterization failed'));
      };
      img.src = url;
    });
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  const INKS = [
    { id: 'vermilion', hex: '#b5452f', en: 'Vermilion', zh: '朱砂' },
    { id: 'indigo', hex: '#2c5d7c', en: 'Indigo', zh: '靛青' },
    { id: 'ink', hex: '#2c2620', en: 'Ink', zh: '徽墨' },
  ];

  const TOOL_DEFS = [
    {
      id: 'pan',
      track: 'annot-tool-pan',
      en: 'Browse',
      zh: '浏览',
      tipEn: 'Browse & pan map (Esc)',
      tipZh: '浏览与拖拽地图（Esc 切回）',
      svg: '<path d="M4.2 2.4l7.8 5.2-3.4.9 1.7 3.7-1.4.6-1.7-3.7-2.4 2.3V2.4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
    },
    {
      id: 'pen',
      track: 'annot-tool-pen',
      en: 'Brush',
      zh: '画笔',
      tipEn: 'Freehand brush (hold Space to pan)',
      tipZh: '自由画笔（按住空格可拖拽地图）',
      svg: '<path d="M11.6 2.2l2.2 2.2-7.6 7.6-3 .8.8-3 7.6-7.6z" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><line x1="9.8" y1="4" x2="12" y2="6.2" stroke="currentColor" stroke-width="1.25"/>',
    },
    {
      id: 'pin',
      track: 'annot-tool-marker',
      en: 'Mark',
      zh: '标记',
      tipEn: 'Drop flag marker (drag to move)',
      tipZh: '落点标旗（可按住拖动）',
      svg: '<circle cx="4.2" cy="13" r="1.4" fill="currentColor"/><line x1="4.2" y1="11.6" x2="4.2" y2="2.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M4.8 3l8 1.9-2.2 1.6 2.2 1.7-8 1.1z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>',
    },
  ];

  function createSvgEl(tag, attrs, parent) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearChildren(el) {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  }

  function buildSmoothPath(pts) {
    if (!pts || !pts.length) return '';
    if (pts.length === 1) {
      const [x, y] = pts[0];
      return `M ${x.toFixed(2)} ${y.toFixed(2)} l 0.01 0`;
    }
    if (pts.length === 2) {
      return `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)} L ${pts[1][0].toFixed(2)} ${pts[1][1].toFixed(2)}`;
    }
    let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      d += ` Q ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last[0].toFixed(2)} ${last[1].toFixed(2)}`;
    return d;
  }

  class AtlasAnnotateMixin {
    _annotText(en, zh) {
      return this.locale === 'en' ? en : this._zh(zh);
    }

    _ensureAnnotState() {
      if (!this._annot) {
        this._annot = {
          open: false,
          tool: 'pan',
          color: INKS[0].hex,
          items: [],
          seq: 0,
          spacePan: false,
          drawing: null,
          dragging: null,
          placingPointerId: null,
          editingId: null,
          editingIsNew: false,
          prevLabel: '',
          barEl: null,
          editorEl: null,
          inputEl: null,
          keysBound: false,
          _openingEvent: null,
        };
      }
      return this._annot;
    }

    _syncAnnotToolCursor() {
      const st = this._ensureAnnotState();
      this._annotActiveTool = st.open ? st.tool : 'pan';
      if (this.svg && this.svg.classList) {
        this.svg.classList.toggle('annot-mode-pen', st.open && st.tool === 'pen');
        this.svg.classList.toggle('annot-mode-pin', st.open && st.tool === 'pin');
        this.svg.classList.toggle('annot-space-pan', st.open && st.tool !== 'pan' && st.spacePan);
      }
    }

    _svgPointToClient(sx, sy, cam = this.camera) {
      const rect =
        this._cameraViewportRect ||
        (typeof this._getUnscaledSvgRect === 'function'
          ? this._getUnscaledSvgRect()
          : this.svg.getBoundingClientRect());
      const scale = Math.min(rect.width / cam.w, rect.height / cam.h);
      const padX = (rect.width - cam.w * scale) * 0.5;
      const padY = (rect.height - cam.h * scale) * 0.5;
      return [
        rect.left + padX + (sx - cam.x) * scale,
        rect.top + padY + (sy - cam.y) * scale,
      ];
    }

    _ensureAnnotateDom() {
      const st = this._ensureAnnotState();
      if (!this.viewportFrame) this.viewportFrame = this._id('viewport-frame');
      if (!this.grpAnnotations) this.grpAnnotations = this._id('grp-annotations');

      if (!st.barEl && this.viewportFrame) {
        const bar = createEl('div', 'is-hidden');
        bar.id = 'annotate-bar';
        bar.setAttribute('role', 'toolbar');

        const toolGroup = createEl('div', 'annot-tool-group');
        for (const def of TOOL_DEFS) {
          const btn = createEl('button', 'annot-btn');
          btn.type = 'button';
          btn.dataset.annotTool = def.id;
          if (def.track) btn.dataset.track = def.track;
          const ico = createSvgEl('svg', {
            class: 'btn-svg',
            viewBox: '0 0 16 16',
            width: '13',
            height: '13',
            'aria-hidden': 'true',
          });
          ico.innerHTML = def.svg;
          btn.appendChild(ico);
          const lbl = createEl('span', 'annot-btn-lbl');
          btn.appendChild(lbl);
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.setAnnotateTool(def.id);
          });
          toolGroup.appendChild(btn);
        }
        bar.appendChild(toolGroup);

        bar.appendChild(createEl('span', 'annot-sep'));

        const inkGroup = createEl('div', 'annot-ink-group');
        for (const ink of INKS) {
          const sw = createEl('button', 'annot-swatch');
          sw.type = 'button';
          sw.dataset.annotColor = ink.hex;
          sw.dataset.track = `annot-ink-${ink.id}`;
          sw.style.setProperty('--ink-color', ink.hex);
          sw.addEventListener('click', (e) => {
            e.stopPropagation();
            st.color = ink.hex;
            if (st.tool === 'pan') this.setAnnotateTool('pen');
            else this._updateAnnotateUi();
          });
          inkGroup.appendChild(sw);
        }
        bar.appendChild(inkGroup);

        bar.appendChild(createEl('span', 'annot-sep'));

        const undoBtn = createEl('button', 'annot-btn annot-act-btn');
        undoBtn.id = 'act-annot-undo';
        undoBtn.type = 'button';
        const undoIco = createSvgEl('svg', {
          class: 'btn-svg',
          viewBox: '0 0 16 16',
          width: '13',
          height: '13',
          'aria-hidden': 'true',
        });
        undoIco.innerHTML =
          '<path d="M5.2 4.2L2.4 7l2.8 2.8" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.8 7h6.6a3.4 3.4 0 1 1 0 6.8H7.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';
        undoBtn.appendChild(undoIco);
        undoBtn.appendChild(createEl('span', 'annot-btn-lbl'));
        undoBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.undoAnnotation();
        });
        bar.appendChild(undoBtn);

        const clearBtn = createEl('button', 'annot-btn annot-act-btn');
        clearBtn.id = 'act-annot-clear';
        clearBtn.type = 'button';
        const clearIco = createSvgEl('svg', {
          class: 'btn-svg',
          viewBox: '0 0 16 16',
          width: '13',
          height: '13',
          'aria-hidden': 'true',
        });
        clearIco.innerHTML =
          '<path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5l.6 8.2h4.8L11 4.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>';
        clearBtn.appendChild(clearIco);
        clearBtn.appendChild(createEl('span', 'annot-btn-lbl'));
        clearBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.clearAnnotations();
        });
        bar.appendChild(clearBtn);

        const exportBtn = createEl('button', 'annot-btn annot-act-btn');
        exportBtn.id = 'act-annot-export';
        exportBtn.type = 'button';
        const exportIco = createSvgEl('svg', {
          class: 'btn-svg',
          viewBox: '0 0 16 16',
          width: '13',
          height: '13',
          'aria-hidden': 'true',
        });
        exportIco.innerHTML =
          '<path d="M8 2.4v7.6M5.2 7.2L8 10l2.8-2.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 11.4v1.6a.9.9 0 0 0 .9.9h8.2a.9.9 0 0 0 .9-.9v-1.6" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>';
        exportBtn.appendChild(exportIco);
        exportBtn.appendChild(createEl('span', 'annot-btn-lbl'));
        exportBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.exportAnnotatedMap();
        });
        bar.appendChild(exportBtn);

        const closeBtn = createEl('button', 'annot-close-btn');
        closeBtn.id = 'act-annot-close';
        closeBtn.type = 'button';
        const closeIco = createSvgEl('svg', {
          class: 'ico-svg',
          viewBox: '0 0 16 16',
          width: '13',
          height: '13',
          'aria-hidden': 'true',
        });
        closeIco.innerHTML =
          '<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>';
        closeBtn.appendChild(closeIco);
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.closeAnnotateBar();
        });
        bar.appendChild(closeBtn);

        this.viewportFrame.appendChild(bar);
        st.barEl = bar;
      }

      if (!st.editorEl && this.viewportFrame) {
        const ed = createEl('form', 'is-hidden');
        ed.id = 'annotate-pin-editor';
        ed.noValidate = true;

        const inp = createEl('textarea');
        inp.id = 'annotate-pin-input';
        inp.rows = 1;
        inp.maxLength = 24;
        inp.autocomplete = 'off';
        ed.appendChild(inp);

        const actions = createEl('div', 'annot-pin-ed-actions');
        const saveBtn = createEl('button', 'annot-ed-btn is-primary');
        saveBtn.id = 'act-annot-pin-save';
        saveBtn.type = 'submit';

        const delBtn = createEl('button', 'annot-ed-btn is-danger');
        delBtn.id = 'act-annot-pin-delete';
        delBtn.type = 'button';

        actions.appendChild(delBtn);
        actions.appendChild(saveBtn);
        ed.appendChild(actions);

        ed.addEventListener('submit', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._commitItemEditor(true);
        });
        delBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._deleteEditingItem();
        });
        inp.addEventListener('keydown', (e) => {
          if (e.isComposing || e.keyCode === 229) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this._commitItemEditor(false);
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            this._commitItemEditor(true);
          }
        });
        ed.addEventListener('pointerdown', (e) => e.stopPropagation());

        this.viewportFrame.appendChild(ed);
        st.editorEl = ed;
        st.inputEl = inp;
      }

      if (!st.keysBound && typeof window !== 'undefined') {
        st.keysBound = true;
        document.addEventListener('pointerdown', (e) => {
          if (st._openingEvent === e) {
            st._openingEvent = null;
            return;
          }
          if (
            st.editorEl &&
            !st.editorEl.classList.contains('is-hidden') &&
            !st.editorEl.contains(e.target) &&
            !(e.target && e.target.closest && e.target.closest('.annot-pin'))
          ) {
            this._commitItemEditor(true);
          }
        });
        window.addEventListener(
          'keydown',
          (e) => {
            if (e.isComposing || e.keyCode === 229) return;
            const target = e.target;
            const inText =
              target &&
              (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
            if (e.key === ' ' && st.open && st.tool !== 'pan' && !inText && !this.challenge) {
              e.preventDefault();
              if (!st.spacePan) {
                st.spacePan = true;
                this._syncAnnotToolCursor();
              }
              return;
            }
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && st.open && !inText) {
              if (st.items.length > 0) {
                e.preventDefault();
                this.undoAnnotation();
              }
              return;
            }
            if (e.key === 'Escape') {
              if (st.editorEl && !st.editorEl.classList.contains('is-hidden')) {
                e.preventDefault();
                e.stopPropagation();
                this._commitItemEditor(false);
                return;
              }
              if (st.open && st.tool !== 'pan' && !inText) {
                const modalOpen = Boolean(
                  (this._id('feedback-modal') && !this._id('feedback-modal').classList.contains('is-hidden')) ||
                    (this._id('more-popover') && !this._id('more-popover').classList.contains('is-hidden')) ||
                    (this._id('layers-popover') && !this._id('layers-popover').classList.contains('is-hidden')) ||
                    (this._id('locale-popover') && !this._id('locale-popover').classList.contains('is-hidden'))
                );
                if (!modalOpen) {
                  e.preventDefault();
                  e.stopPropagation();
                  this.setAnnotateTool('pan');
                }
              }
            }
          },
          true
        );
        window.addEventListener('keyup', (e) => {
          if (e.key === ' ' && st.spacePan) {
            st.spacePan = false;
            this._syncAnnotToolCursor();
          }
        });
        window.addEventListener('blur', () => {
          this._cancelActiveAnnotGesture();
          if (st.spacePan) {
            st.spacePan = false;
            this._syncAnnotToolCursor();
          }
        });
      }
    }

    _updateAnnotateUi() {
      const st = this._ensureAnnotState();
      if (!st.barEl) return;
      st.barEl.setAttribute('aria-label', this._annotText('Desktop map annotations', '桌面标注工具栏'));

      TOOL_DEFS.forEach((def) => {
        const btn = st.barEl.querySelector(`[data-annot-tool="${def.id}"]`);
        if (!btn) return;
        const active = st.tool === def.id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.title = this._annotText(def.tipEn, def.tipZh);
        const lbl = btn.querySelector('.annot-btn-lbl');
        if (lbl) lbl.textContent = this._annotText(def.en, def.zh);
      });

      INKS.forEach((ink) => {
        const sw = st.barEl.querySelector(`[data-annot-color="${ink.hex}"]`);
        if (!sw) return;
        const active = st.color === ink.hex;
        sw.classList.toggle('is-active', active);
        sw.setAttribute('aria-pressed', active ? 'true' : 'false');
        const label = this._annotText(ink.en, ink.zh);
        sw.title = label;
        sw.setAttribute('aria-label', label);
      });

      const empty = st.items.length === 0;
      const undoBtn = this._id('act-annot-undo');
      if (undoBtn) {
        undoBtn.disabled = empty;
        undoBtn.title = this._annotText('Undo last (Ctrl/Cmd+Z)', '撤销上一笔（Ctrl/Cmd+Z）');
        const lbl = undoBtn.querySelector('.annot-btn-lbl');
        if (lbl) lbl.textContent = this._annotText('Undo', '撤销');
      }
      const clearBtn = this._id('act-annot-clear');
      if (clearBtn) {
        clearBtn.disabled = empty;
        clearBtn.title = this._annotText('Clear all annotations', '清空全部标注');
        const lbl = clearBtn.querySelector('.annot-btn-lbl');
        if (lbl) lbl.textContent = this._annotText('Clear', '清空');
      }
      const exportBtn = this._id('act-annot-export');
      if (exportBtn) {
        exportBtn.disabled = Boolean(st._exporting);
        exportBtn.classList.toggle('is-flash', Boolean(st._exportFlash));
        exportBtn.title = this._annotText('Export current map as PNG', '导出当前标注舆图（PNG）');
        const lbl = exportBtn.querySelector('.annot-btn-lbl');
        if (lbl && !st._exportFlash) {
          lbl.textContent = st._exporting
            ? this._annotText('Saving…', '导出中…')
            : this._annotText('Export', '导出');
        }
      }
      const closeBtn = this._id('act-annot-close');
      if (closeBtn) {
        const closeLbl = this._annotText('Close toolbar (keeps drawings on map)', '收起工具栏（保留图上标注）');
        closeBtn.title = closeLbl;
        closeBtn.setAttribute('aria-label', closeLbl);
      }

      if (st.inputEl) {
        st.inputEl.maxLength = 24;
        st.inputEl.placeholder = this._annotText('Label (optional)', '题签文字（可留空）');
      }
      const saveBtn = this._id('act-annot-pin-save');
      if (saveBtn) saveBtn.textContent = this._annotText('Save', '确定');
      const delBtn = this._id('act-annot-pin-delete');
      if (delBtn) delBtn.textContent = this._annotText('Delete', '删除');
    }

    _cancelActiveAnnotGesture() {
      const st = this._ensureAnnotState();
      if (st.drawing) {
        const dr = st.drawing;
        st.drawing = null;
        if (dr.el && dr.el.parentNode) dr.el.parentNode.removeChild(dr.el);
        if (this.svg && typeof this.svg.releasePointerCapture === 'function') {
          try { this.svg.releasePointerCapture(dr.pointerId); } catch (_) {}
        }
      }
      if (st.dragging) {
        const dr = st.dragging;
        st.dragging = null;
        if (this.svg && typeof this.svg.releasePointerCapture === 'function') {
          try { this.svg.releasePointerCapture(dr.pointerId); } catch (_) {}
        }
        if (dr.moved && typeof this._rescaleSvgTypography === 'function') {
          this._rescaleSvgTypography();
        }
      }
      st.placingPointerId = null;
    }

    openAnnotateBar() {
      if (this.challenge && typeof this.stopChallenge === 'function') {
        this.stopChallenge();
      }
      this._ensureAnnotateDom();
      const st = this._ensureAnnotState();
      st.open = true;
      if (st.tool === 'pan' && st.items.length === 0) {
        st.tool = 'pen';
      }
      if (st.barEl) st.barEl.classList.remove('is-hidden');
      if (this.viewportFrame) this.viewportFrame.classList.add('has-active-annotate');
      this._syncAnnotToolCursor();
      this._updateAnnotateUi();
      if (typeof this._syncAnnotateTriggerUi === 'function') this._syncAnnotateTriggerUi();
      if (this.hoverTip && st.tool !== 'pan') {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
    }

    closeAnnotateBar() {
      const st = this._ensureAnnotState();
      this._cancelActiveAnnotGesture();
      this._commitItemEditor(true);
      if (st._exportTimer) {
        clearTimeout(st._exportTimer);
        st._exportTimer = null;
      }
      st._exportFlash = false;
      const exportBtn = this._id('act-annot-export');
      if (exportBtn && exportBtn.classList) exportBtn.classList.remove('is-flash');
      st.open = false;
      st.spacePan = false;
      this.setAnnotateTool('pan');
      if (st.barEl) st.barEl.classList.add('is-hidden');
      if (this.viewportFrame) this.viewportFrame.classList.remove('has-active-annotate');
      this._syncAnnotToolCursor();
      if (typeof this._syncAnnotateTriggerUi === 'function') this._syncAnnotateTriggerUi();
    }

    setAnnotateTool(tool) {
      const st = this._ensureAnnotState();
      if (tool !== 'pan' && tool !== 'pen' && tool !== 'pin') return;
      this._cancelActiveAnnotGesture();
      this._commitItemEditor(true);
      st.tool = tool;
      st.spacePan = false;
      this._syncAnnotToolCursor();
      this._updateAnnotateUi();
      if (tool !== 'pan' && this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
    }

    undoAnnotation() {
      const st = this._ensureAnnotState();
      if (!st.items.length) return;
      const last = st.items.pop();
      if (last && st.editingId === last.id) {
        this._hideItemEditor();
      }
      if (last && last.el && last.el.parentNode) {
        last.el.parentNode.removeChild(last.el);
      }
      this._updateAnnotateUi();
    }

    clearAnnotations() {
      const st = this._ensureAnnotState();
      this._cancelActiveAnnotGesture();
      this._hideItemEditor();
      for (const item of st.items) {
        if (item.el && item.el.parentNode) {
          item.el.parentNode.removeChild(item.el);
        }
      }
      st.items = [];
      this._updateAnnotateUi();
    }

    _renderPinSvg(item) {
      if (!item || !item.el) return;
      clearChildren(item.el);
      const text = (item.label || '').replace(/\n+/g, ' ').trim();
      item.label = text;
      const c = item.color;

      if (!text) {
        // Sandtable swallowtail flag on concentric ground dot
        createSvgEl(
          'circle',
          { class: 'annot-pin-hit', cx: 5, cy: -10, r: 15, fill: 'transparent' },
          item.el
        );
        createSvgEl(
          'circle',
          {
            cx: 0,
            cy: 0,
            r: 2.8,
            fill: 'rgba(250, 246, 237, 0.92)',
            stroke: c,
            'stroke-width': '1.2',
          },
          item.el
        );
        createSvgEl(
          'circle',
          { cx: 0, cy: 0, r: 1.2, fill: c },
          item.el
        );
        createSvgEl(
          'line',
          {
            x1: 0,
            y1: -2.5,
            x2: 0,
            y2: -19,
            stroke: c,
            'stroke-width': '1.5',
            'stroke-linecap': 'round',
          },
          item.el
        );
        createSvgEl(
          'circle',
          { cx: 0, cy: -19.4, r: 1.3, fill: c },
          item.el
        );
        createSvgEl(
          'path',
          {
            class: 'annot-pin-flag',
            d: 'M 0.6 -18.6 L 14.2 -15.6 L 10.8 -13.4 L 14.2 -10.8 L 0.6 -9.2 Z',
            fill: c,
            stroke: '#faf6ed',
            'stroke-width': '1.15',
            'stroke-linejoin': 'round',
          },
          item.el
        );
        return;
      }

      // Concentric ground anchor + hairline stem + parchment slip with left ink bar
      createSvgEl(
        'circle',
        { class: 'annot-pin-hit', cx: 0, cy: -10, r: 15, fill: 'transparent' },
        item.el
      );
      createSvgEl(
        'circle',
        {
          class: 'annot-pin-ring',
          cx: 0,
          cy: 0,
          r: 5.2,
          fill: 'rgba(250, 246, 237, 0.92)',
          stroke: c,
          'stroke-width': '1.25',
        },
        item.el
      );
      createSvgEl(
        'circle',
        {
          class: 'annot-pin-core',
          cx: 0,
          cy: 0,
          r: 2.3,
          fill: c,
        },
        item.el
      );
      createSvgEl(
        'line',
        {
          class: 'annot-pin-stem',
          x1: 0,
          y1: -5.2,
          x2: 0,
          y2: -13.5,
          stroke: c,
          'stroke-width': '1.15',
          'stroke-opacity': '0.78',
        },
        item.el
      );

      const tag = createSvgEl('g', { class: 'annot-pin-tag' }, item.el);
      const estW =
        typeof this._estimateLocalTextWidth === 'function'
          ? this._estimateLocalTextWidth(text, 11, 0.3)
          : text.length * 10;
      const boxW = Math.max(30, estW + 17);
      const boxH = 20;
      const topY = -33.5;
      const leftX = -boxW * 0.5;
      createSvgEl(
        'rect',
        {
          class: 'annot-pin-label-bg',
          x: leftX.toFixed(1),
          y: topY,
          width: boxW.toFixed(1),
          height: boxH,
          rx: 3,
        },
        tag
      );
      createSvgEl(
        'rect',
        {
          class: 'annot-pin-accent',
          x: leftX.toFixed(1),
          y: topY,
          width: '3.2',
          height: boxH,
          rx: 1.5,
          fill: c,
        },
        tag
      );
      const txtEl = createSvgEl(
        'text',
        {
          class: 'annot-pin-label-text',
          x: (leftX + 3.2 + (boxW - 3.2) * 0.5).toFixed(1),
          y: topY + 13.7,
          'text-anchor': 'middle',
        },
        tag
      );
      txtEl.textContent = text;
    }

    _createPinItem(sx, sy, color) {
      this._ensureAnnotateDom();
      const st = this._ensureAnnotState();
      if (!this.grpAnnotations) return null;
      const id = `annot-${++st.seq}`;
      const g = createSvgEl(
        'g',
        {
          class: 'annot-pin',
          'data-annot-id': id,
          'data-x': sx.toFixed(2),
          'data-y': sy.toFixed(2),
        },
        this.grpAnnotations
      );
      const item = {
        id,
        type: 'pin',
        color,
        sx,
        sy,
        label: '',
        el: g,
      };
      this._renderPinSvg(item);
      st.items.push(item);
      if (typeof this._rescaleSvgTypography === 'function') {
        this._rescaleSvgTypography();
      }
      this._updateAnnotateUi();
      return item;
    }

    _openItemEditor(item, isNew, sourceEvent = null) {
      this._ensureAnnotateDom();
      const st = this._ensureAnnotState();
      if (!st.editorEl || !st.inputEl || !this.viewportFrame) return;

      st._openingEvent = sourceEvent || null;
      st.editingId = item.id;
      st.editingIsNew = Boolean(isNew);
      st.prevLabel = isNew ? '' : item.label || '';
      st.inputEl.value = item.label || '';
      st.editorEl.classList.remove('is-hidden');
      this._updateAnnotateUi();

      const vfRect = this.viewportFrame.getBoundingClientRect();
      const [cx, cy] = this._svgPointToClient(item.sx, item.sy);
      const edRect = st.editorEl.getBoundingClientRect();
      const ew = edRect.width || 226;
      const eh = edRect.height || 76;
      const pad = 10;
      const left = Math.max(pad, Math.min(vfRect.width - ew - pad, cx - vfRect.left - ew * 0.5));
      let top = cy - vfRect.top - eh - 28;
      if (top < pad) {
        top = Math.min(vfRect.height - eh - pad, cy - vfRect.top + 18);
      }
      st.editorEl.style.left = `${Math.round(left)}px`;
      st.editorEl.style.top = `${Math.round(top)}px`;

      requestAnimationFrame(() => {
        if (st.inputEl) {
          st.inputEl.focus();
          st.inputEl.select();
        }
      });
    }

    _hideItemEditor() {
      const st = this._ensureAnnotState();
      if (st.editorEl) st.editorEl.classList.add('is-hidden');
      st.editingId = null;
      st.editingIsNew = false;
      st.prevLabel = '';
    }

    _removeItemById(id) {
      const st = this._ensureAnnotState();
      const idx = st.items.findIndex((it) => it.id === id);
      if (idx < 0) return;
      const [removed] = st.items.splice(idx, 1);
      if (removed && removed.el && removed.el.parentNode) {
        removed.el.parentNode.removeChild(removed.el);
      }
      this._updateAnnotateUi();
    }

    _commitItemEditor(save) {
      const st = this._ensureAnnotState();
      if (!st.editingId) return;
      const item = st.items.find((it) => it.id === st.editingId);
      const isNew = st.editingIsNew;
      if (!item) {
        this._hideItemEditor();
        return;
      }

      const nextVal = save && st.inputEl ? st.inputEl.value.trim() : st.prevLabel;
      item.label = nextVal.replace(/\n+/g, ' ').trim();
      this._renderPinSvg(item);
      this._hideItemEditor();
    }

    _deleteEditingItem() {
      const st = this._ensureAnnotState();
      if (!st.editingId) return;
      const id = st.editingId;
      this._hideItemEditor();
      this._removeItemById(id);
    }

    _onAnnotPointerDown(e) {
      const st = this._ensureAnnotState();
      if (e.pointerType === 'mouse' && e.button !== 0) return false;
      if (e.pointerType === 'touch') return false;

      if (!st.spacePan && !(st.open && st.tool === 'pen')) {
        const hitEl =
          e.target && e.target.closest ? e.target.closest('.annot-pin') : null;
        if (hitEl && hitEl.dataset && hitEl.dataset.annotId) {
          const item = st.items.find((it) => it.id === hitEl.dataset.annotId);
          if (item) {
            const [grabX, grabY] = this._clientToSvgPoint(e.clientX, e.clientY);
            st.dragging = {
              pointerId: e.pointerId,
              item,
              startClientX: e.clientX,
              startClientY: e.clientY,
              offsetX: item.sx - grabX,
              offsetY: item.sy - grabY,
              moved: false,
            };
            if (this.svg && typeof this.svg.setPointerCapture === 'function') {
              try {
                this.svg.setPointerCapture(e.pointerId);
              } catch (_) {}
            }
            return true;
          }
        }
      }

      if (!st.open || st.tool === 'pan' || st.spacePan) return false;

      this._ensureAnnotateDom();
      if (!this.grpAnnotations) return false;

      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }

      if (st.tool === 'pen') {
        this._commitItemEditor(true);
        const pt = this._clientToSvgPoint(e.clientX, e.clientY);
        const pathEl = createSvgEl(
          'path',
          {
            class: 'annot-stroke',
            d: buildSmoothPath([pt]),
            stroke: st.color,
            fill: 'none',
            'stroke-width': '2.5',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'vector-effect': 'non-scaling-stroke',
          },
          this.grpAnnotations
        );
        st.drawing = {
          pointerId: e.pointerId,
          color: st.color,
          pts: [pt],
          lastClientX: e.clientX,
          lastClientY: e.clientY,
          el: pathEl,
        };
        if (this.svg && typeof this.svg.setPointerCapture === 'function') {
          try {
            this.svg.setPointerCapture(e.pointerId);
          } catch (_) {}
        }
        return true;
      }

      if (st.tool === 'pin') {
        this._commitItemEditor(true);
        st.placingPointerId = e.pointerId;
        const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
        const item = this._createPinItem(sx, sy, st.color);
        if (item) {
          this._openItemEditor(item, true, e);
        }
        return true;
      }

      return false;
    }

    _onAnnotPointerMove(e) {
      const st = this._ensureAnnotState();
      if (st.dragging && st.dragging.pointerId === e.pointerId) {
        const dr = st.dragging;
        if (!dr.moved && Math.hypot(e.clientX - dr.startClientX, e.clientY - dr.startClientY) > 4) {
          dr.moved = true;
          this._commitItemEditor(true);
        }
        if (dr.moved) {
          const [cx, cy] = this._clientToSvgPoint(e.clientX, e.clientY);
          dr.item.sx = cx + dr.offsetX;
          dr.item.sy = cy + dr.offsetY;
          dr.item.el.setAttribute('data-x', dr.item.sx.toFixed(2));
          dr.item.el.setAttribute('data-y', dr.item.sy.toFixed(2));
          const invScale = (1 / Math.sqrt(1000 / this.camera.w)).toFixed(3);
          dr.item.el.setAttribute(
            'transform',
            `translate(${dr.item.sx.toFixed(2)},${dr.item.sy.toFixed(2)}) scale(${invScale})`
          );
        }
        return true;
      }

      if (!st.drawing || st.drawing.pointerId !== e.pointerId) return false;
      const distPx = Math.hypot(e.clientX - st.drawing.lastClientX, e.clientY - st.drawing.lastClientY);
      if (distPx < 2.5) return true;
      const pt = this._clientToSvgPoint(e.clientX, e.clientY);
      st.drawing.pts.push(pt);
      st.drawing.lastClientX = e.clientX;
      st.drawing.lastClientY = e.clientY;
      st.drawing.el.setAttribute('d', buildSmoothPath(st.drawing.pts));
      return true;
    }

    _onAnnotPointerUp(e) {
      const st = this._ensureAnnotState();
      if (st.placingPointerId !== null && st.placingPointerId === e.pointerId) {
        st.placingPointerId = null;
        return true;
      }
      if (st.dragging && st.dragging.pointerId === e.pointerId) {
        const dr = st.dragging;
        st.dragging = null;
        if (this.svg && typeof this.svg.releasePointerCapture === 'function') {
          try {
            this.svg.releasePointerCapture(e.pointerId);
          } catch (_) {}
        }
        if (dr.moved) {
          if (typeof this._rescaleSvgTypography === 'function') {
            this._rescaleSvgTypography();
          }
        } else if (e.type !== 'pointercancel') {
          this._commitItemEditor(true);
          this._openItemEditor(dr.item, false);
        }
        return true;
      }

      if (!st.drawing || st.drawing.pointerId !== e.pointerId) return false;
      const dr = st.drawing;
      st.drawing = null;
      if (this.svg && typeof this.svg.releasePointerCapture === 'function') {
        try {
          this.svg.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
      if (dr.pts.length === 1) {
        const pt = this._clientToSvgPoint(e.clientX, e.clientY);
        const movedPx = Math.hypot(e.clientX - dr.lastClientX, e.clientY - dr.lastClientY);
        if (movedPx >= 1.5) {
          dr.pts.push(pt);
        }
      }
      if (dr.pts.length <= 1) {
        dr.el.setAttribute('d', buildSmoothPath(dr.pts));
        dr.el.setAttribute('stroke-width', '4.2');
      } else {
        dr.el.setAttribute('d', buildSmoothPath(dr.pts));
      }
      st.items.push({ id: `annot-${++st.seq}`, type: 'stroke', color: dr.color, el: dr.el });
      this._updateAnnotateUi();
      return true;
    }

    _getExportTitleText() {
      const dyn = this.dynasties && this.dynasties[this.dynastyIdx];
      const yr =
        typeof this.formatYear === 'function'
          ? this.formatYear(this.year)
          : String(this.year || '');
      const dynLbl = dyn
        ? this.locale === 'en'
          ? typeof this.dynastyName === 'function'
            ? this.dynastyName(dyn)
            : dyn.title || ''
          : typeof this.dynastyTitle === 'function'
            ? this.dynastyTitle(dyn)
            : dyn.title || ''
        : '';
      const raw = dynLbl ? `${yr} · ${dynLbl}` : yr;
      return this.locale === 'en' ? raw : this._zh(raw);
    }

    _paintExportOverlays(ctx, cw, ch) {
      const scale = cw / 1440;
      const pad = Math.round(22 * Math.max(0.85, Math.min(1.25, scale)));
      const titleText = this._getExportTitleText();
      if (titleText) {
        const fontSize = Math.round(16 * Math.max(0.88, Math.min(1.18, scale)));
        ctx.save();
        ctx.font = `600 ${fontSize}px ${EXPORT_SERIF}`;
        const tw = ctx.measureText(titleText).width;
        const px = Math.round(14 * Math.max(0.85, Math.min(1.15, scale)));
        const h = Math.round(fontSize * 1.9);
        const w = Math.ceil(tw + px * 2);
        drawRoundedRectPath(ctx, pad, pad, w, h, 8);
        ctx.fillStyle = 'rgba(250, 246, 237, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(139, 108, 76, 0.34)';
        ctx.lineWidth = Math.max(1, 1.2 * scale);
        ctx.stroke();
        ctx.fillStyle = '#2b2622';
        ctx.textBaseline = 'middle';
        ctx.fillText(titleText, pad + px, pad + h * 0.5 + 0.5);
        ctx.restore();
      }

      // Subtle antique colophon watermark at bottom-right.
      const wmScale = Math.max(0.85, Math.min(1.2, scale));
      const sealSize = Math.round(18 * wmScale);
      const textSize = Math.round(12.5 * wmScale);
      const wmText =
        this.locale === 'en'
          ? 'Jiangshan Atlas · deanchen.me/jiangshan-map'
          : this._zh('江山时序 · deanchen.me/jiangshan-map');
      ctx.save();
      ctx.font = `500 ${textSize}px ${EXPORT_SANS}`;
      const wmW = ctx.measureText(wmText).width;
      const gap = Math.round(7 * wmScale);
      const innerPx = Math.round(10 * wmScale);
      const boxH = Math.round(28 * wmScale);
      const boxW = Math.ceil(sealSize + gap + wmW + innerPx * 2);
      const bx = cw - pad - boxW;
      const by = ch - pad - boxH;
      drawRoundedRectPath(ctx, bx, by, boxW, boxH, 6);
      ctx.fillStyle = 'rgba(250, 246, 237, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 108, 76, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const sx = bx + innerPx;
      const sy = by + (boxH - sealSize) * 0.5;
      drawRoundedRectPath(ctx, sx, sy, sealSize, sealSize, 3);
      ctx.fillStyle = 'rgba(181, 69, 47, 0.88)';
      ctx.fill();
      ctx.fillStyle = '#faf6ed';
      ctx.font = `700 ${Math.round(10 * wmScale)}px ${EXPORT_SERIF}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this._zh('江'), sx + sealSize * 0.5, sy + sealSize * 0.5 + 0.5);

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(43, 38, 34, 0.74)';
      ctx.font = `500 ${textSize}px ${EXPORT_SANS}`;
      ctx.fillText(wmText, sx + sealSize + gap, by + boxH * 0.5 + 0.5);
      ctx.restore();
    }

    async _renderAnnotatedMapCanvas({ includeTerrain = true } = {}) {
      if (!this.svg || typeof document === 'undefined' || typeof XMLSerializer === 'undefined') {
        return null;
      }
      this._commitItemEditor(true);
      if (typeof this._commitStageTransform === 'function') this._commitStageTransform();
      const rect = this.svg.getBoundingClientRect();
      const cam = this.camera || { x: 0, y: 0, w: 1000, h: 700 };
      const aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : cam.w / cam.h;
      const scale =
        rect.width > 0 && rect.height > 0
          ? Math.min(rect.width / cam.w, rect.height / cam.h)
          : 1;
      const visW = rect.width > 0 ? rect.width / scale : cam.w;
      const visH = rect.height > 0 ? rect.height / scale : cam.h;
      const visX = cam.x - (visW - cam.w) * 0.5;
      const visY = cam.y - (visH - cam.h) * 0.5;

      const cw = Math.min(2400, Math.max(1200, Math.round((rect.width || 960) * 2)));
      const ch = Math.max(400, Math.round(cw / aspect));

      const clone = this.svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('xmlns:xlink', XLINK_NS);
      clone.setAttribute('width', String(cw));
      clone.setAttribute('height', String(ch));
      clone.setAttribute('viewBox', `${visX.toFixed(2)} ${visY.toFixed(2)} ${visW.toFixed(2)} ${visH.toFixed(2)}`);
      if (this.viewportFrame && this.viewportFrame.className) {
        const baseCls = clone.getAttribute('class') || '';
        clone.setAttribute('class', `${baseCls} ${this.viewportFrame.className}`.trim());
      }
      clone.classList.remove('is-camera-moving');

      const grpTerrain = this._id('grp-terrain');
      const terrainVisible = Boolean(
        includeTerrain && (!grpTerrain || !grpTerrain.classList.contains('is-hidden'))
      );
      if (terrainVisible) {
        const reliefClone = clone.querySelector('#terrain-relief-img');
        const reliefSrc =
          (reliefClone &&
            (reliefClone.getAttribute('href') ||
              reliefClone.getAttributeNS(XLINK_NS, 'href') ||
              reliefClone.getAttribute('data-href'))) ||
          TERRAIN_ASSET_PATH;
        const reliefDataUrl = reliefClone ? await loadExportAssetDataUrl(reliefSrc) : null;

        const tileClones = Array.from(clone.querySelectorAll('.terrain-tile'));
        const tileTasks = [];
        for (const tileEl of tileClones) {
          if (!tileEl.classList.contains('is-loaded')) {
            if (tileEl.parentNode) tileEl.parentNode.removeChild(tileEl);
            continue;
          }
          const tx = parseFloat(tileEl.getAttribute('x')) || 0;
          const ty = parseFloat(tileEl.getAttribute('y')) || 0;
          const tw = parseFloat(tileEl.getAttribute('width')) || 0;
          const th = parseFloat(tileEl.getAttribute('height')) || 0;
          const inView =
            tw > 0 &&
            th > 0 &&
            tx < visX + visW &&
            tx + tw > visX &&
            ty < visY + visH &&
            ty + th > visY;
          const tileSrc =
            tileEl.getAttribute('href') || tileEl.getAttributeNS(XLINK_NS, 'href') || '';
          if (!inView || !tileSrc) {
            if (tileEl.parentNode) tileEl.parentNode.removeChild(tileEl);
            continue;
          }
          tileTasks.push(
            loadExportAssetDataUrl(tileSrc).then((dataUrl) => {
              if (!dataUrl) {
                if (tileEl.parentNode) tileEl.parentNode.removeChild(tileEl);
                return;
              }
              tileEl.setAttribute('href', dataUrl);
              tileEl.setAttributeNS(XLINK_NS, 'xlink:href', dataUrl);
            })
          );
        }
        if (tileTasks.length) await Promise.all(tileTasks);

        if (reliefClone && reliefDataUrl) {
          reliefClone.setAttribute('href', reliefDataUrl);
          reliefClone.setAttributeNS(XLINK_NS, 'xlink:href', reliefDataUrl);
          reliefClone.removeAttribute('data-href');
          reliefClone.removeAttribute('data-href-mobile');
          clone.classList.remove('is-terrain-pending');
          clone.classList.add('terrain-active');
        } else {
          for (const imgEl of clone.querySelectorAll('image')) {
            if (imgEl.parentNode) imgEl.parentNode.removeChild(imgEl);
          }
          clone.classList.remove('terrain-active');
        }
      } else {
        for (const imgEl of clone.querySelectorAll('image')) {
          if (imgEl.parentNode) imgEl.parentNode.removeChild(imgEl);
        }
      }

      // Drop any stray external <image> nodes that could block SVG-as-Image rasterization.
      for (const imgEl of clone.querySelectorAll('image')) {
        const href = imgEl.getAttribute('href') || imgEl.getAttributeNS(XLINK_NS, 'href') || '';
        if (!href.startsWith('data:') && imgEl.parentNode) {
          imgEl.parentNode.removeChild(imgEl);
        }
      }

      const docLang =
        (document.documentElement && document.documentElement.getAttribute('lang')) || '';
      const styleText = collectExportStyles(docLang);
      if (styleText) {
        const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        styleEl.textContent = styleText;
        const defs = clone.querySelector('defs') || clone;
        defs.insertBefore(styleEl, defs.firstChild);
      }

      const svgText = new XMLSerializer().serializeToString(clone);
      const svgImg = await loadSvgAsImage(svgText);

      const oceanEl = this._id('ocean-bg');
      let oceanFill = '#e8e3d6';
      if (oceanEl && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        const fill = window.getComputedStyle(oceanEl).fill;
        if (fill && fill !== 'none') oceanFill = fill;
      }

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = oceanFill;
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(svgImg, 0, 0, cw, ch);
      this._paintExportOverlays(ctx, cw, ch);
      const dataUrl = canvas.toDataURL('image/png');
      return { canvas, dataUrl, width: cw, height: ch };
    }

    async exportAnnotatedMap(opts = {}) {
      const st = this._ensureAnnotState();
      if (st._exporting) return null;
      st._exporting = true;
      this._updateAnnotateUi();
      const exportBtn = this._id('act-annot-export');
      const flashLabel = (en, zh) => {
        if (!exportBtn) return;
        const lbl = exportBtn.querySelector('.annot-btn-lbl');
        if (lbl) lbl.textContent = this._annotText(en, zh);
        st._exportFlash = true;
        if (exportBtn.classList) exportBtn.classList.add('is-flash');
        if (st._exportTimer) clearTimeout(st._exportTimer);
        st._exportTimer = setTimeout(() => {
          st._exportTimer = null;
          st._exportFlash = false;
          if (exportBtn.classList) exportBtn.classList.remove('is-flash');
          this._updateAnnotateUi();
        }, 1800);
      };
      try {
        const res = await this._renderAnnotatedMapCanvas(opts);
        if (!res || !res.dataUrl) {
          flashLabel('Failed', '导出失败');
          return null;
        }
        if (opts.download !== false && typeof document !== 'undefined') {
          const yrTag =
            this.year < 0 ? `bce${Math.abs(Math.round(this.year))}` : `${Math.round(this.year || 0)}`;
          let href = res.dataUrl;
          let revokeUrl = '';
          if (
            res.canvas &&
            typeof res.canvas.toBlob === 'function' &&
            typeof URL !== 'undefined' &&
            typeof URL.createObjectURL === 'function'
          ) {
            const pngBlob = await new Promise((resolve) => {
              try {
                res.canvas.toBlob((b) => resolve(b || null), 'image/png');
              } catch (_) {
                resolve(null);
              }
            });
            if (pngBlob) {
              revokeUrl = URL.createObjectURL(pngBlob);
              href = revokeUrl;
            }
          }
          const a = document.createElement('a');
          a.download = `jiangshan-map-${yrTag}.png`;
          a.href = href;
          document.body.appendChild(a);
          a.click();
          a.remove();
          if (revokeUrl) {
            setTimeout(() => {
              try {
                URL.revokeObjectURL(revokeUrl);
              } catch (_) {}
            }, 10000);
          }
        }
        flashLabel('Saved', '已保存');
        return res;
      } catch (_) {
        flashLabel('Failed', '导出失败');
        return null;
      } finally {
        st._exporting = false;
        if (!st._exportFlash) this._updateAnnotateUi();
      }
    }
  }

  function install(Ctrl) {
    Ctrl._extendPrototype(AtlasAnnotateMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
