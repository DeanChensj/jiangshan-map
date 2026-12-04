/**
 * Desktop Map Annotation Module (桌面标注 · 画笔、标记与文字)
 * Lazy-loaded on demand when opening the desktop annotation toolbar.
 * Anchors freehand brush strokes, unlabeled markers (sandtable flag / flat parchment pin),
 * parchment-slip labels, and lightweight text notes in SVG geographic coordinates
 * so annotations stay aligned across zoom, pan, and dynasty switches.
 * Zero external dependencies, XSS-safe DOM creation, no emojis.
 */
(function () {
  'use strict';

  const INKS = [
    { id: 'vermilion', hex: '#b5452f', en: 'Vermilion', zh: '朱砂' },
    { id: 'indigo', hex: '#2c5d7c', en: 'Indigo', zh: '靛青' },
    { id: 'ink', hex: '#2c2620', en: 'Ink', zh: '徽墨' },
  ];

  const MARKER_STYLES = [
    {
      id: 'flag',
      track: 'annot-marker-flag',
      en: 'Flag',
      zh: '小旗',
      subEn: 'Sandtable pennant',
      subZh: '沙盘燕尾小旗',
      svg: '<circle cx="4.2" cy="13" r="1.4" fill="currentColor"/><line x1="4.2" y1="11.6" x2="4.2" y2="2.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M4.8 3l8 1.9-2.2 1.6 2.2 1.7-8 1.1z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>',
    },
    {
      id: 'drop',
      track: 'annot-marker-drop',
      en: 'Pin',
      zh: '图钉',
      subEn: 'Flat parchment pin',
      subZh: '扁平宣纸图钉',
      svg: '<path d="M8 14.2C5.2 11.1 3.6 8.5 3.6 6.2a4.4 4.4 0 1 1 8.8 0c0 2.3-1.6 4.9-4.4 8z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/><circle cx="8" cy="6.2" r="1.5" fill="currentColor"/>',
    },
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
      hasCaret: true,
      tipEn: 'Drop marker (choose Flag or Pin; drag to move)',
      tipZh: '落点标记（可选小旗或图钉，可按住拖动）',
      svg: MARKER_STYLES[0].svg,
    },
    {
      id: 'text',
      track: 'annot-tool-text',
      en: 'Text',
      zh: '文字',
      tipEn: 'Add parchment text note (Shift+Enter for newline; drag to move)',
      tipZh: '添加地图题注（Shift+Enter 换行，可按住拖动）',
      svg: '<path d="M3.2 4.2V3h9.6v1.2M8 3v10M5.8 13h4.4" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>',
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
          markerStyle: 'flag',
          color: INKS[0].hex,
          items: [],
          seq: 0,
          spacePan: false,
          drawing: null,
          dragging: null,
          editingId: null,
          editingIsNew: false,
          prevLabel: '',
          barEl: null,
          markerMenuEl: null,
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
        this.svg.classList.toggle('annot-mode-text', st.open && st.tool === 'text');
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

    _syncTextareaRows() {
      const st = this._ensureAnnotState();
      if (!st.inputEl) return;
      const editingItem = st.editingId
        ? st.items.find((it) => it.id === st.editingId)
        : null;
      if (editingItem && editingItem.type === 'text') {
        const lines = (st.inputEl.value || '').split('\n').length;
        st.inputEl.rows = Math.max(1, Math.min(3, lines));
      } else {
        st.inputEl.rows = 1;
      }
    }

    _closeMarkerMenu() {
      const st = this._ensureAnnotState();
      if (st.markerMenuEl) {
        st.markerMenuEl.classList.add('is-hidden');
      }
      if (st.barEl) {
        const mBtn = st.barEl.querySelector('[data-annot-tool="pin"]');
        if (mBtn) mBtn.setAttribute('aria-expanded', 'false');
      }
    }

    _openMarkerMenu() {
      this._ensureAnnotateDom();
      const st = this._ensureAnnotState();
      if (!st.markerMenuEl || !st.barEl || !this.viewportFrame) return;
      const mBtn = st.barEl.querySelector('[data-annot-tool="pin"]');
      if (!mBtn) return;

      st.markerMenuEl.classList.remove('is-hidden');
      mBtn.setAttribute('aria-expanded', 'true');
      const vfRect = this.viewportFrame.getBoundingClientRect();
      const btnRect = mBtn.getBoundingClientRect();
      const menuW = st.markerMenuEl.offsetWidth || 156;
      const left = Math.max(
        10,
        Math.min(vfRect.width - menuW - 10, btnRect.left - vfRect.left)
      );
      const top = Math.round(btnRect.bottom - vfRect.top + 6);
      st.markerMenuEl.style.left = `${Math.round(left)}px`;
      st.markerMenuEl.style.top = `${top}px`;
    }

    _toggleMarkerMenu() {
      const st = this._ensureAnnotState();
      if (st.markerMenuEl && !st.markerMenuEl.classList.contains('is-hidden')) {
        this._closeMarkerMenu();
      } else {
        this._openMarkerMenu();
      }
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
          if (def.hasCaret) {
            btn.setAttribute('aria-haspopup', 'menu');
            btn.setAttribute('aria-expanded', 'false');
          }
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
          if (def.hasCaret) {
            btn.appendChild(createEl('span', 'annot-caret', '▾'));
          }
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (def.id === 'pin') {
              if (st.tool !== 'pin') {
                this.setAnnotateTool('pin');
                this._openMarkerMenu();
              } else {
                this._toggleMarkerMenu();
              }
              return;
            }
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

      if (!st.markerMenuEl && this.viewportFrame) {
        const menu = createEl('div', 'is-hidden');
        menu.id = 'annotate-marker-menu';
        menu.setAttribute('role', 'menu');

        for (const ms of MARKER_STYLES) {
          const opt = createEl('button', 'annot-marker-opt');
          opt.type = 'button';
          opt.setAttribute('role', 'menuitemradio');
          opt.dataset.markerStyle = ms.id;
          opt.dataset.track = ms.track;

          const ico = createSvgEl('svg', {
            class: 'btn-svg',
            viewBox: '0 0 16 16',
            width: '14',
            height: '14',
            'aria-hidden': 'true',
          });
          ico.innerHTML = ms.svg;
          opt.appendChild(ico);

          const textWrap = createEl('span', 'annot-opt-text');
          textWrap.appendChild(createEl('span', 'annot-opt-title'));
          textWrap.appendChild(createEl('span', 'annot-opt-sub'));
          opt.appendChild(textWrap);
          opt.appendChild(createEl('span', 'annot-opt-check', '✓'));

          opt.addEventListener('click', (e) => {
            e.stopPropagation();
            st.markerStyle = ms.id;
            st.tool = 'pin';
            this._closeMarkerMenu();
            this._syncAnnotToolCursor();
            this._updateAnnotateUi();
          });
          menu.appendChild(opt);
        }

        menu.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.viewportFrame.appendChild(menu);
        st.markerMenuEl = menu;
      }

      if (!st.editorEl && this.viewportFrame) {
        const ed = createEl('form', 'is-hidden');
        ed.id = 'annotate-pin-editor';
        ed.noValidate = true;

        const inp = createEl('textarea');
        inp.id = 'annotate-pin-input';
        inp.rows = 1;
        inp.maxLength = 60;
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
        inp.addEventListener('input', () => {
          this._syncTextareaRows();
        });
        inp.addEventListener('keydown', (e) => {
          if (e.isComposing || e.keyCode === 229) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this._commitItemEditor(false);
            return;
          }
          if (e.key === 'Enter' && !e.shiftKey) {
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
          if (
            st.markerMenuEl &&
            !st.markerMenuEl.classList.contains('is-hidden') &&
            !st.markerMenuEl.contains(e.target) &&
            !(e.target && e.target.closest && e.target.closest('[data-annot-tool="pin"]'))
          ) {
            this._closeMarkerMenu();
          }
          if (st._openingEvent === e) {
            st._openingEvent = null;
            return;
          }
          if (
            st.editorEl &&
            !st.editorEl.classList.contains('is-hidden') &&
            !st.editorEl.contains(e.target) &&
            !(e.target && e.target.closest && e.target.closest('.annot-pin, .annot-text'))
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
              if (st.markerMenuEl && !st.markerMenuEl.classList.contains('is-hidden')) {
                e.preventDefault();
                e.stopPropagation();
                this._closeMarkerMenu();
                return;
              }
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
        if (def.id === 'pin') {
          const ico = btn.querySelector('.btn-svg');
          const styleDef = MARKER_STYLES.find((m) => m.id === st.markerStyle) || MARKER_STYLES[0];
          if (ico) ico.innerHTML = styleDef.svg;
        }
      });

      if (st.markerMenuEl) {
        st.markerMenuEl.setAttribute(
          'aria-label',
          this._annotText('Choose marker icon', '选择标记样式')
        );
        MARKER_STYLES.forEach((ms) => {
          const opt = st.markerMenuEl.querySelector(`[data-marker-style="${ms.id}"]`);
          if (!opt) return;
          const selected = st.markerStyle === ms.id;
          opt.classList.toggle('is-selected', selected);
          opt.setAttribute('aria-checked', selected ? 'true' : 'false');
          const t = opt.querySelector('.annot-opt-title');
          const s = opt.querySelector('.annot-opt-sub');
          if (t) t.textContent = this._annotText(ms.en, ms.zh);
          if (s) s.textContent = this._annotText(ms.subEn, ms.subZh);
        });
      }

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
      const closeBtn = this._id('act-annot-close');
      if (closeBtn) {
        const closeLbl = this._annotText('Close toolbar (keeps drawings on map)', '收起工具栏（保留图上标注）');
        closeBtn.title = closeLbl;
        closeBtn.setAttribute('aria-label', closeLbl);
      }

      if (st.inputEl) {
        const editingItem = st.editingId
          ? st.items.find((it) => it.id === st.editingId)
          : null;
        const isText = Boolean(editingItem && editingItem.type === 'text');
        st.inputEl.maxLength = isText ? 60 : 24;
        st.inputEl.placeholder = isText
          ? this._annotText('Enter note (Shift+Enter for newline)', '输入题注文字（Shift+Enter 换行）')
          : this._annotText('Label (optional)', '题签文字（可留空）');
      }
      const saveBtn = this._id('act-annot-pin-save');
      if (saveBtn) saveBtn.textContent = this._annotText('Save', '确定');
      const delBtn = this._id('act-annot-pin-delete');
      if (delBtn) delBtn.textContent = this._annotText('Delete', '删除');
    }

    openAnnotateBar() {
      if (this.challenge && typeof this.endChallenge === 'function') {
        this.endChallenge();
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
      this._closeMarkerMenu();
      this._commitItemEditor(true);
      st.open = false;
      st.spacePan = false;
      st.drawing = null;
      st.dragging = null;
      this.setAnnotateTool('pan');
      if (st.barEl) st.barEl.classList.add('is-hidden');
      if (this.viewportFrame) this.viewportFrame.classList.remove('has-active-annotate');
      this._syncAnnotToolCursor();
      if (typeof this._syncAnnotateTriggerUi === 'function') this._syncAnnotateTriggerUi();
    }

    setAnnotateTool(tool) {
      const st = this._ensureAnnotState();
      if (tool !== 'pan' && tool !== 'pen' && tool !== 'pin' && tool !== 'text') return;
      if (tool !== 'pin') this._closeMarkerMenu();
      this._commitItemEditor(true);
      st.tool = tool;
      st.spacePan = false;
      st.drawing = null;
      st.dragging = null;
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
      this._closeMarkerMenu();
      this._hideItemEditor();
      for (const item of st.items) {
        if (item.el && item.el.parentNode) {
          item.el.parentNode.removeChild(item.el);
        }
      }
      st.items = [];
      st.drawing = null;
      st.dragging = null;
      this._updateAnnotateUi();
    }

    _renderPinSvg(item) {
      if (!item || !item.el) return;
      clearChildren(item.el);
      const text = (item.label || '').replace(/\n+/g, ' ').trim();
      item.label = text;
      const c = item.color;

      if (!text) {
        if (item.markerStyle === 'drop') {
          // Option B: Flat matte parchment teardrop pin
          createSvgEl(
            'circle',
            { class: 'annot-pin-hit', cx: 0, cy: -10, r: 14, fill: 'transparent' },
            item.el
          );
          createSvgEl(
            'ellipse',
            { cx: 0, cy: 0.3, rx: 3.4, ry: 1.2, fill: c, 'fill-opacity': '0.22' },
            item.el
          );
          createSvgEl(
            'path',
            {
              class: 'annot-pin-drop',
              d: 'M 0 -0.6 C -4.6 -5.4 -7.4 -9.4 -7.4 -13.2 A 7.4 7.4 0 1 1 7.4 -13.2 C 7.4 -9.4 4.6 -5.4 0 -0.6 Z',
              fill: c,
              stroke: '#faf6ed',
              'stroke-width': '1.35',
              'stroke-linejoin': 'round',
            },
            item.el
          );
          createSvgEl(
            'circle',
            { cx: 0, cy: -13.2, r: 2.6, fill: '#faf6ed' },
            item.el
          );
          return;
        }

        // Option A: Sandtable swallowtail flag on concentric ground dot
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

    _renderTextSvg(item) {
      if (!item || !item.el) return;
      clearChildren(item.el);
      const raw = (item.label || '').trim();
      const lines = raw
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
      if (!lines.length) return;

      const lineH = 16;
      const padX = 8;
      const padY = 5;
      let maxW = 0;
      for (const ln of lines) {
        const w =
          typeof this._estimateLocalTextWidth === 'function'
            ? this._estimateLocalTextWidth(ln, 12.5, 0.3)
            : ln.length * 12;
        if (w > maxW) maxW = w;
      }
      const boxW = Math.max(32, maxW + padX * 2);
      const boxH = lines.length * lineH + padY * 2;
      const leftX = -boxW * 0.5;
      const topY = -boxH * 0.5;

      createSvgEl(
        'rect',
        {
          class: 'annot-text-bg',
          x: leftX.toFixed(1),
          y: topY.toFixed(1),
          width: boxW.toFixed(1),
          height: boxH.toFixed(1),
          rx: 4,
        },
        item.el
      );
      const txtEl = createSvgEl(
        'text',
        {
          class: 'annot-text-body',
          x: 0,
          y: (topY + padY + 11.8).toFixed(1),
          'text-anchor': 'middle',
          fill: item.color,
        },
        item.el
      );
      lines.forEach((ln, idx) => {
        const ts = createSvgEl(
          'tspan',
          {
            x: 0,
            dy: idx === 0 ? '0' : String(lineH),
          },
          txtEl
        );
        ts.textContent = ln;
      });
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
        markerStyle: st.markerStyle,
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

    _createTextItem(sx, sy, color) {
      this._ensureAnnotateDom();
      const st = this._ensureAnnotState();
      if (!this.grpAnnotations) return null;
      const id = `annot-${++st.seq}`;
      const g = createSvgEl(
        'g',
        {
          class: 'annot-text',
          'data-annot-id': id,
          'data-x': sx.toFixed(2),
          'data-y': sy.toFixed(2),
        },
        this.grpAnnotations
      );
      const item = { id, type: 'text', color, sx, sy, label: '', el: g };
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
      this._syncTextareaRows();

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
      if (item.type === 'text') {
        const cleaned = nextVal
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3)
          .join('\n');
        if (!cleaned && (isNew || save)) {
          const idToRemove = item.id;
          this._hideItemEditor();
          this._removeItemById(idToRemove);
          return;
        }
        item.label = cleaned;
        this._renderTextSvg(item);
      } else {
        item.label = nextVal.replace(/\n+/g, ' ').trim();
        this._renderPinSvg(item);
      }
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
          e.target && e.target.closest ? e.target.closest('.annot-pin, .annot-text') : null;
        if (hitEl && hitEl.dataset && hitEl.dataset.annotId) {
          const item = st.items.find((it) => it.id === hitEl.dataset.annotId);
          if (item) {
            this._closeMarkerMenu();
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
      this._closeMarkerMenu();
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

      if (st.tool === 'pin' || st.tool === 'text') {
        this._commitItemEditor(true);
        const [sx, sy] = this._clientToSvgPoint(e.clientX, e.clientY);
        const item =
          st.tool === 'pin'
            ? this._createPinItem(sx, sy, st.color)
            : this._createTextItem(sx, sy, st.color);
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
