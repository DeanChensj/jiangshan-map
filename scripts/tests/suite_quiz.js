'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

async function runQuizSuite(ctx) {
  ctx.ensureHydrated();
  const {
    ROOT,
    JS_DIR,
    sandbox,
    ControllerClass,
    ctrl,
    provinces,
    snapshots,
    dynasties,
    enLocale,
    indexHtml,
    tangDyn,
    createMockElement,
    createMockEvent,
  } = ctx;
  const origLocale = ctrl.locale;
  try {
  {
    // Exercise the actual header listeners: the quiz menu owns its keyboard
    // navigation rather than allowing Home/End/arrows to move the atlas timeline.
    let focused = null;
    const makeButton = (id) => {
      const el = createMockElement('button', { id });
      el.focus = () => { focused = el; };
      return el;
    };
    const trigger = makeButton('act-challenge');
    const era = makeButton('act-quiz-era');
    const locate = makeButton('act-quiz-locate');
    const pop = createMockElement('div', { id: 'quiz-popover' });
    pop.classList.add('is-hidden');
    pop.appendChild(era);
    pop.appendChild(locate);
    const els = new Map([[trigger.id, trigger], [era.id, era], [locate.id, locate], [pop.id, pop]]);
    const modes = [];
    const menuCtrl = Object.assign(Object.create(ControllerClass.prototype), {
      _id: (id) => els.get(id) || null,
      _closeQuickSearch: () => {},
      _syncQuizPopoverDailySubtitles: () => {},
      _openChallenge: (opts) => modes.push(opts.variant),
      stopAutoplay: () => {},
      clearCustomRoute: () => {},
    });
    const previousDoc = sandbox.document;
    try {
      sandbox.document = { addEventListener: () => {} };
      menuCtrl._attachHeaderPopoverListeners();
    } finally {
      sandbox.document = previousDoc;
    }
    const key = (el, value, overrides = {}) => {
      const target = el === pop ? focused : el;
      const ev = createMockEvent({ type: 'keydown', key: value, target, ...overrides });
      el.dispatchEvent(ev);
      return ev;
    };
    trigger.focus();
    trigger.click();
    assert.strictEqual(trigger.getAttribute('aria-expanded'), 'true');
    assert.strictEqual(focused, era, 'Opening the quiz menu focuses its first option');
    assert(key(pop, 'ArrowDown').propagationStopped);
    assert.strictEqual(focused, locate);
    key(pop, 'ArrowDown');
    assert.strictEqual(focused, era, 'Down wraps to first option');
    key(pop, 'ArrowUp');
    assert.strictEqual(focused, locate, 'Up wraps to last option');
    const home = key(pop, 'Home');
    assert(home.defaultPrevented && home.propagationStopped, 'Home must not move the atlas timeline');
    assert.strictEqual(focused, era);
    const end = key(pop, 'End');
    assert(end.defaultPrevented && end.propagationStopped);
    assert.strictEqual(focused, locate);
    const right = key(pop, 'ArrowRight');
    assert(right.defaultPrevented && right.propagationStopped, 'Menu arrows must not step timeline');
    assert.strictEqual(focused, locate);
    assert(key(pop, 'Escape').propagationStopped);
    assert.strictEqual(trigger.getAttribute('aria-expanded'), 'false');
    assert.strictEqual(focused, trigger, 'Escape returns focus to the menu button');
    key(trigger, 'ArrowUp');
    assert.strictEqual(focused, locate, 'ArrowUp opens the menu on its last option');
    const tab = key(pop, 'Tab');
    assert(!tab.defaultPrevented, 'Tab must retain native focus travel from the trigger');
    assert.strictEqual(focused, trigger);
    assert.strictEqual(trigger.getAttribute('aria-expanded'), 'false');
    key(trigger, 'ArrowDown');
    assert.strictEqual(focused, era);
    era.click();
    assert.strictEqual(trigger.getAttribute('aria-expanded'), 'false');
    assert.deepStrictEqual(modes, ['era'], 'Existing menu activation is preserved');
    trigger.click();
    locate.click();
    assert.deepStrictEqual(modes, ['era', 'locate']);
  }
  {
    const makeQuizEl = (tag = 'div') =>
      createMockElement(tag, {
        checked: true,
        onclick: null,
        getBoundingClientRect: () => ({ left: 10, top: 10, right: 90, bottom: 30, width: 800, height: 600 }),
        getComputedTextLength: () => 44,
      });
    const quizEls = new Map();
    const getQuizEl = (id) => {
      if (!quizEls.has(id)) quizEls.set(id, makeQuizEl('div'));
      return quizEls.get(id);
    };
    const qCtrl = Object.create(ControllerClass.prototype);
    Object.assign(qCtrl, {
      projector: new sandbox.window.MercatorProjector(1000, 700, {
        west: 66,
        east: 142,
        south: 14,
        north: 55,
      }),
      dynasties,
      snapshots,
      enLocale,
      minYear: ctrl.minYear,
      maxYear: ctrl.maxYear,
      locale: 'zh',
      year: -221,
      dynastyIdx: 1,
      camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 },
      svg: makeQuizEl('svg'),
      grpChallenge: makeQuizEl('g'),
      grpSettlements: makeQuizEl('g'),
      grpMilestones: makeQuizEl('g'),
      hoverTip: makeQuizEl('div'),
      _id: getQuizEl,
      _svgNode: (tag, attrs = {}, parent = null) => {
        const n = makeQuizEl(tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (parent) parent.appendChild(n);
        return n;
      },
      _applyZhHantDom: () => {},
      _recordGestureClick: () => {},
      stopAutoplay: () => {},
      clearCustomRoute: () => {},
      closeMilestoneBalloon: () => {},
      closeGenealogyCard: () => {},
      _syncImmersivePaneState: () => {},
      _scheduleUrlSync: () => {},
      _syncDocumentSeoMeta: () => {},
      _animateCameraTo: (cam) => { qCtrl.camera = { ...cam }; },
      _getDefaultCamera: () => ({ x: 0, y: 0, w: 1000, h: 700, zoom: 1 }),
      resetCamera: () => {},
      jumpToYear: (y) => { qCtrl.year = y; },
      _ensureDynastySnapshots: () => Promise.resolve(),
      _invalidateTypographyLayout: () => {},
      _syncMobileOverlayState: () => {},
      _rescaleSvgTypography: () => { qCtrl._rescaleQuizChip(1000, 1); },
    });
    qCtrl._initTimelineBands();
    if (!sandbox.window.JiangshanQuizPoster) {
      vm.runInContext(
        fs.readFileSync(path.join(JS_DIR, 'quiz_poster.js'), 'utf8'),
        sandbox
      );
    }
    for (const loc of ['zh', 'zh-tw', 'en']) {
      qCtrl.locale = loc;
      qCtrl.startChallenge({ preferCurrentDynasty: true });
      assert(qCtrl.challenge && qCtrl.challenge.deck.length === 5, `Quiz deck failed for ${loc}`);
      assert.strictEqual(
        getQuizEl('challenge-mobile-dock').classList.contains('is-hidden'),
        false,
        `Mobile dock must show on startChallenge (${loc})`
      );
      assert.strictEqual(
        getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
        true,
        `Mobile CTA must stay hidden before dropping a pin (${loc})`
      );
      qCtrl._previewLocatePin(500, 350);
      assert(Array.isArray(qCtrl.challenge.pendingGuess), `pendingGuess not set for ${loc}`);
      assert.strictEqual(
        getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
        false,
        `Mobile CTA must show after dropping a pin (${loc})`
      );
      assert.strictEqual(qCtrl._quizChipAt(50, 20), true, `_quizChipAt hit failed for ${loc}`);
      assert.strictEqual(qCtrl._quizChipAt(500, 500), false, `_quizChipAt miss failed for ${loc}`);
      const [tx, ty] = qCtrl.projector.toScreen(...qCtrl.challenge.deck[0].settlement.coord);
      qCtrl._evaluateLocateClick(tx, ty);
      assert.strictEqual(qCtrl.challenge.answered, true);
      assert.strictEqual(qCtrl.challenge.lastPts, 20);
      assert.strictEqual(qCtrl.challenge.history.length, 1, `Expected quiz history for ${loc}`);
      assert.strictEqual(
        getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
        false,
        `Mobile CTA must show Next Question after reveal (${loc})`
      );
      qCtrl._finishChallenge();
      assert.strictEqual(qCtrl.challenge.finished, true);
      assert.strictEqual(
        getQuizEl('challenge-mobile-dock').classList.contains('is-hidden'),
        false,
        `Mobile dock must remain visible on quiz finish for bottom finish actions (${loc})`
      );
      assert.strictEqual(
        getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
        true,
        `Round CTA must hide on quiz finish (${loc})`
      );
      assert.strictEqual(
        getQuizEl('challenge-mobile-finish-actions').classList.contains('is-hidden'),
        false,
        `Mobile finish action row must show on quiz finish (${loc})`
      );
      assert.strictEqual(
        getQuizEl('act-share-quiz').classList.contains('is-hidden'),
        false,
        `#act-share-quiz must be visible after finishing quiz (${loc})`
      );
      const pData = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
      assert.strictEqual(pData.total, 20);
      assert.strictEqual(pData.maxTotal, 100);
      assert.strictEqual(pData.items.length, 1);
      assert(pData.best && pData.rankTitle && pData.sealText, `Poster metadata missing for ${loc}`);
      assert.strictEqual(pData.worst, null, `Single-round worst should be null for ${loc}`);
      const finishSummary = qCtrl._formatChallengeFinishSummary();
      assert(
        loc === 'en'
          ? finishSummary.includes('Pinpoint') && finishSummary.includes('Scorecard poster ready.')
          : finishSummary.includes('0 km'),
        `Finish summary missing best pin hook for ${loc}: ${finishSummary}`
      );
      assert(
        loc === 'en'
          ? pData.items[0].dynEn && !/[\u4e00-\u9fff]/.test(pData.items[0].dynEn + pData.items[0].ancEn)
          : Boolean(pData.items[0].dynZh && pData.items[0].ancZh),
        `Poster dynasty/place label invalid for ${loc}: ${JSON.stringify(pData.items[0])}`
      );
      qCtrl.stopChallenge();
      assert.strictEqual(qCtrl.challenge, null);
      assert.strictEqual(
        getQuizEl('challenge-mobile-dock').classList.contains('is-hidden'),
        true,
        `Mobile dock must hide on stopChallenge (${loc})`
      );
      assert.strictEqual(
        getQuizEl('challenge-mobile-finish-actions').classList.contains('is-hidden'),
        true,
        `Mobile finish action row must hide on stopChallenge (${loc})`
      );
      assert.strictEqual(
        getQuizEl('act-share-quiz').classList.contains('is-hidden'),
        true,
        `#act-share-quiz must hide on stopChallenge (${loc})`
      );
    }

    // Era Guess Quiz (看图断代) scoring, deck, clue sanitization, lifecycle, and poster tests
    {
      const exact = qCtrl._scoreEraGuess(1145, 1141, 1161, false);
      assert.strictEqual(exact.errYears, 0);
      assert.strictEqual(exact.pts, 20);
      const exactHint = qCtrl._scoreEraGuess(1145, 1141, 1161, true);
      assert.strictEqual(exactHint.pts, 15, 'Paid clue must deduct 5 pts from round score');
      const zeroClamped = qCtrl._scoreEraGuess(1800, -221, -210, true);
      assert.strictEqual(zeroClamped.pts, 0, 'Hint penalty must clamp at >= 0');
      const near = qCtrl._scoreEraGuess(1171, 1141, 1161, false);
      assert(near.errYears === 10 && near.pts >= 17 && near.pts <= 19, `Unexpected near score: ${JSON.stringify(near)}`);

      const segs = qCtrl._getEraScaleSegments();
      assert.strictEqual(segs.length, 17, 'Era ruler must expose 17 pre-PRC dynasty bands');
      assert(!segs.some((s) => s.dynasty.key === 'prc'), 'Era ruler must exclude prc');
      for (const testY of [-403, -221, 100, 618, 1141, 1644, 1949]) {
        const pct = qCtrl._eraYearToPct(testY);
        const rt = qCtrl._eraPctToYear(pct);
        assert(Math.abs(rt - testY) <= 1, `Piecewise scale roundtrip drifted at ${testY}: got ${rt}`);
      }
      assert.strictEqual(
        qCtrl._eraDynastyAtYear(316) && qCtrl._eraDynastyAtYear(316).key,
        'xijin',
        '_eraDynastyAtYear(316) must resolve to Western Jin (xijin), not Warring States'
      );
      assert.strictEqual(
        qCtrl._eraDynastyAtYear(317) && qCtrl._eraDynastyAtYear(317).key,
        'dongjin',
        '_eraDynastyAtYear(317) must resolve to Eastern Jin (dongjin)'
      );
      assert.strictEqual(
        qCtrl._eraDynastyAtYear(1949) && qCtrl._eraDynastyAtYear(1949).key,
        'roc',
        '_eraDynastyAtYear(1949) must resolve to Republic of China (roc)'
      );
      for (let testY = -403; testY <= 1948; testY++) {
        if (testY === 0) continue;
        const eraDyn = qCtrl._eraDynastyAtYear(testY);
        const expectedDyn = dynasties[qCtrl._findDynastyIndex(testY)];
        assert.strictEqual(
          eraDyn && eraDyn.key,
          expectedDyn && expectedDyn.key,
          `_eraDynastyAtYear(${testY}) drifted from _findDynastyIndex`
        );
      }

      for (const loc of ['zh', 'zh-tw', 'en']) {
        qCtrl.locale = loc;
        qCtrl.year = 755;
        qCtrl.dynastyIdx = dynasties.findIndex((d) => d.key === 'tang');
        qCtrl.startChallenge({ variant: 'locate' });
        const savedPreView = qCtrl._preChallengeView;
        assert(savedPreView && savedPreView.year === 755, `Locate start must record _preChallengeView (${loc})`);

        qCtrl.startChallenge({ variant: 'era', preferCurrentDynasty: true });
        assert(
          qCtrl.challenge &&
            qCtrl.challenge.variant === 'era' &&
            qCtrl.challenge.deck.length === 5,
          `Era deck failed for ${loc}`
        );
        assert.strictEqual(
          qCtrl._preChallengeView,
          savedPreView,
          `Switching from locate to era tab must preserve original _preChallengeView (${loc})`
        );
        assert.strictEqual(
          qCtrl.challenge.deck[0].dynasty.key,
          'tang',
          `preferCurrentDynasty must put Tang first (${loc})`
        );
        const dynKeys = new Set(qCtrl.challenge.deck.map((r) => r.dynasty.key));
        assert.strictEqual(dynKeys.size, 5, `Era deck must span 5 distinct dynasties (${loc})`);
        assert(!dynKeys.has('prc'), `Era deck must exclude prc (${loc})`);

        for (const rd of qCtrl.challenge.deck) {
          const clue = qCtrl._buildEraClueText(rd);
          assert(clue && clue.length >= 6, `Clue empty for ${rd.dynasty.key} (${loc})`);
          assert(
            !/(?:公元前?\d+|\b\d{3,4}\s*(?:BCE|CE)\b|\d{2,4}年|前\d{2,4})/i.test(clue),
            `Era clue leaked explicit year in ${loc}: ${clue}`
          );
        }

        // All 228 pre-PRC phases must sanitize cleanly in zh & en
        for (const d of qCtrl.dynasties) {
          if (!d || d.key === 'prc') continue;
          const phases = d.phases || [];
          for (let pi = 0; pi < phases.length; pi++) {
            const sy = pi === 0 ? d.fromYear : phases[pi - 1].until;
            const ey = Math.min(d.toYear, phases[pi].until - 1);
            const ms = qCtrl._pickEraMilestone(d, sy, ey);
            const clue = qCtrl._buildEraClueText({
              dynasty: d,
              phase: phases[pi],
              phaseIdx: pi,
              startYear: sy,
              endYear: ey,
              milestone: ms,
            });
            assert(clue && clue.length >= 6, `Empty clue ${d.key}[${pi}] (${loc})`);
            assert(
              !/前\d{2,4}|\b\d{3,4}\s*(?:BCE|CE)\b|当朝朝|Seven the realm|(?<!\d),\s*000/i.test(
                clue
              ),
              `Corrupt or leaky clue ${d.key}[${pi}] (${loc}): ${clue}`
            );
          }
        }

        // Shifting year must update needle cleanly without rebuilding the whole dock DOM
        let fullDockRenders = 0;
        const origRenderEraDock = qCtrl._renderEraDock.bind(qCtrl);
        let needleUpdates = 0;
        const origNeedleOnly = qCtrl._updateEraDockNeedleOnly.bind(qCtrl);
        qCtrl._renderEraDock = () => {
          fullDockRenders++;
          return origRenderEraDock();
        };
        qCtrl._updateEraDockNeedleOnly = () => {
          needleUpdates++;
          return origNeedleOnly();
        };
        qCtrl._shiftEraGuessYear(10);
        assert.strictEqual(
          fullDockRenders,
          0,
          `_shiftEraGuessYear must not trigger full _renderEraDock rebuild (${loc})`
        );
        assert.strictEqual(
          needleUpdates,
          1,
          `_shiftEraGuessYear must update needle incrementally (${loc})`
        );
        qCtrl._renderEraDock = origRenderEraDock;
        qCtrl._updateEraDockNeedleOnly = origNeedleOnly;

        if (loc === 'zh') {
          assert(
            indexHtml.includes('id="quiz-popover"') &&
              indexHtml.includes('id="act-quiz-era"') &&
              indexHtml.includes('id="act-quiz-locate"') &&
              indexHtml.indexOf('id="act-quiz-era"') < indexHtml.indexOf('id="act-quiz-locate"') &&
              !indexHtml.includes('id="act-quiz-mobile-copy"') &&
              indexHtml.includes('id="challenge-mode-title"') &&
              !indexHtml.includes('id="challenge-mode-tabs"') &&
              !indexHtml.includes('id="tab-quiz-locate"') &&
              !indexHtml.includes('id="tab-quiz-era"'),
            'index.html must expose #quiz-popover with Era Guess first, omit duplicate #act-quiz-mobile-copy, and keep static #challenge-mode-title'
          );
          const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
          assert(
            styleCss.includes('.quiz-popover {') &&
              styleCss.includes('.is-era-challenge:not(.is-challenge-answered) .polity-shape:not(.neighbor):nth-of-type(6n+1)') &&
              styleCss.includes('#viewport-frame.is-era-challenge[data-era-shift="1"]') &&
              styleCss.includes('.era-ruler-viewport') &&
              styleCss.includes('.era-year-stepper') &&
              styleCss.includes('touch-action: none;'),
            'css/style.css must style .quiz-popover, rotated blind-map palette, unified ruler viewport, stepper, and touch-action: none'
          );
          assert(
            /^[0-5]$/.test(String(getQuizEl('viewport-frame').dataset.eraShift || '')),
            'presentEraRound must assign viewport-frame.dataset.eraShift in 0..5'
          );
          assert.strictEqual(
            getQuizEl('challenge-mode-title').textContent,
            '看图断代',
            'Era challenge must update #challenge-mode-title'
          );

          // Verify unified ruler (wheel zoom, dblclick reset, touch hold zoom), direct year input
          // (desktop #inp-era-year + mobile #era-mobile-year-editor), and keyboard arrow nudge
          const dockEl = getQuizEl('era-quiz-dock');
          const bindStub = (el) => {
            el.dispatch = (type, ev = {}) =>
              el.dispatchEvent(createMockEvent({ type, ...ev }));
            return el;
          };
          const scrubberBoxStub = bindStub(makeQuizEl('div'));
          const viewportStub = bindStub(makeQuizEl('div'));
          viewportStub.clientWidth = 400;
          viewportStub.scrollLeft = 0;
          viewportStub.getBoundingClientRect = () => ({ left: 100, top: 700, width: 400, height: 34 });
          const contentStub = makeQuizEl('div');
          contentStub.clientWidth = 400;
          const trackStub = bindStub(makeQuizEl('div'));
          trackStub.getBoundingClientRect = () => ({ left: 100, top: 700, width: 400, height: 34 });
          const ticksStub = makeQuizEl('div');
          const mobBubbleStub = makeQuizEl('button');
          const mobMainStub = makeQuizEl('span');
          mobBubbleStub.querySelector = (s) => (s === '.era-mob-main' ? mobMainStub : null);
          const floatBubbleStub = makeQuizEl('div');
          floatBubbleStub.offsetWidth = 140;
          const needleStub = makeQuizEl('div');
          const yearInputStub = bindStub(makeQuizEl('input'));
          const mobFormStub = bindStub(makeQuizEl('form'));
          mobFormStub.classList.add('is-hidden');
          const mobEraBtnStub = makeQuizEl('button');
          const mobUnitStub = makeQuizEl('span');
          const mobGoBtnStub = makeQuizEl('button');
          const mobCloseBtnStub = makeQuizEl('button');
          const mobInpStub = bindStub(makeQuizEl('input'));

          const origDockQS = dockEl.querySelector;
          const origDockQSA = dockEl.querySelectorAll;
          const submitBtnStub = makeQuizEl('button');
          dockEl.querySelector = (sel) => {
            if (sel === '.era-dock-scrubber') return scrubberBoxStub;
            if (sel === '#era-ruler-viewport') return viewportStub;
            if (sel === '#era-ruler-content') return contentStub;
            if (sel === '#era-ruler-track') return trackStub;
            if (sel === '.era-ruler-ticks') return ticksStub;
            if (sel === '.era-mobile-bubble') return mobBubbleStub;
            if (sel === '.era-float-bubble') return floatBubbleStub;
            if (sel === '.era-guess-needle') return needleStub;
            if (sel === '#inp-era-year') return yearInputStub;
            if (sel === '#act-era-year-edit') return mobBubbleStub;
            if (sel === '#era-mobile-year-editor') return mobFormStub;
            if (sel === '#act-era-mobile-era') return mobEraBtnStub;
            if (sel === '#txt-era-mobile-year-suffix') return mobUnitStub;
            if (sel === '#act-era-mobile-year-go') return mobGoBtnStub;
            if (sel === '#act-era-mobile-year-close') return mobCloseBtnStub;
            if (sel === '#inp-era-mobile-year') return mobInpStub;
            if (sel === '#act-era-dock-submit') return submitBtnStub;
            return null;
          };
          dockEl.querySelectorAll = () => [];
          const savedEraWidth = sandbox.window.innerWidth;
          const savedTimers = {
            setTimeout: sandbox.setTimeout,
            clearTimeout: sandbox.clearTimeout,
          };
          let fakeTimerSeq = 1;
          const fakeTimeouts = new Map();
          sandbox.setTimeout = (fn) => {
            const id = fakeTimerSeq++;
            fakeTimeouts.set(id, fn);
            return id;
          };
          sandbox.clearTimeout = (id) => fakeTimeouts.delete(id);
          try {
            // 1) Desktop layout verification: renders .era-year-stepper with #inp-era-year and zero .era-nudge-btn
            sandbox.window.innerWidth = 1280;
            qCtrl._renderEraDock();
            const desktopHtml = dockEl.innerHTML;
            assert(
              desktopHtml.includes('class="era-year-stepper"') &&
                desktopHtml.includes('id="inp-era-year"') &&
                !desktopHtml.includes('era-nudge-btn') &&
                !desktopHtml.includes('data-delta="-10"') &&
                !desktopHtml.includes('data-delta="10"') &&
                !desktopHtml.includes('era-pull-hint'),
              'Desktop Era dock must render .era-year-stepper with #inp-era-year and zero .era-nudge-btn or pull hint'
            );

            // 2) Desktop #inp-era-year direct entry, zero-skip, clamping, Enter/Escape & keydown guard
            yearInputStub.value = '755';
            yearInputStub.dispatch('input');
            assert.strictEqual(qCtrl.challenge.guessYear, 755, 'Typing 755 in #inp-era-year must update guessYear live');

            yearInputStub.value = '-221';
            yearInputStub.dispatch('input');
            assert.strictEqual(qCtrl.challenge.guessYear, -221, 'Typing -221 in #inp-era-year must set BCE year');

            yearInputStub.value = '0';
            yearInputStub.dispatch('change');
            assert.notStrictEqual(qCtrl.challenge.guessYear, 0, 'Year 0 must be skipped in #inp-era-year');

            yearInputStub.value = '-999';
            yearInputStub.dispatch('change');
            assert.strictEqual(qCtrl.challenge.guessYear, -403, 'Out-of-range BCE must clamp to -403');

            yearInputStub.value = '2050';
            yearInputStub.dispatch('change');
            assert.strictEqual(qCtrl.challenge.guessYear, 1949, 'Out-of-range CE must clamp to 1949');

            let enterPrevented = false;
            let enterStopped = false;
            yearInputStub.value = '1127';
            yearInputStub.dispatch('keydown', {
              key: 'Enter',
              preventDefault: () => { enterPrevented = true; },
              stopPropagation: () => { enterStopped = true; },
            });
            assert(enterPrevented && enterStopped, 'Enter in #inp-era-year must prevent default and stop propagation');
            assert.strictEqual(qCtrl.challenge.guessYear, 1127, 'Enter in #inp-era-year must commit typed year');
            assert.strictEqual(qCtrl.challenge.answered, false, 'Enter in #inp-era-year must not submit round');

            yearInputStub.value = '999';
            yearInputStub.dispatch('keydown', {
              key: 'Escape',
              preventDefault: () => {},
              stopPropagation: () => {},
            });
            assert.strictEqual(qCtrl.challenge.guessYear, 1127, 'Escape in #inp-era-year must keep prior guessYear');
            assert.strictEqual(yearInputStub.value, '1127', 'Escape must revert input display value');

            assert.strictEqual(
              qCtrl._handleEraQuizKeydown(createMockEvent({ key: 'Enter', target: { tagName: 'INPUT' } })),
              false,
              '_handleEraQuizKeydown must ignore Enter coming from INPUT'
            );

            // 3) Desktop wheel zoom + dblclick reset (blocks map zoom)
            let prevented = false;
            let stopped = false;
            scrubberBoxStub.dispatch('wheel', {
              deltaY: -180,
              deltaX: 0,
              deltaMode: 0,
              clientX: 300,
              shiftKey: false,
              preventDefault: () => { prevented = true; },
              stopPropagation: () => { stopped = true; },
            });
            assert(prevented && stopped, 'Era ruler wheel handler must block map zoom');
            assert(
              qCtrl.challenge._rulerView.end - qCtrl.challenge._rulerView.start < 1,
              'Wheel up on Era ruler must zoom _rulerView span below 1'
            );
            assert(
              viewportStub.classList.contains('is-zoomed'),
              'Wheel zoom must add .is-zoomed on #era-ruler-viewport'
            );
            scrubberBoxStub.dispatch('dblclick');
            assert.strictEqual(
              qCtrl.challenge._rulerView.start,
              0,
              'Double-click on Era ruler must reset _rulerView.start to 0'
            );
            assert.strictEqual(
              qCtrl.challenge._rulerView.end,
              1,
              'Double-click on Era ruler must reset _rulerView.end to 1'
            );
            assert.strictEqual(
              viewportStub.classList.contains('is-zoomed'),
              false,
              'Double-click reset must remove .is-zoomed'
            );

            // 4) Mobile touch hold-to-zoom (350ms) + release reset + no nudge buttons
            sandbox.window.innerWidth = 375;
            qCtrl._renderEraDock();
            assert(
              dockEl.innerHTML.includes('id="act-era-year-edit"') &&
                dockEl.innerHTML.includes('id="era-mobile-year-editor"') &&
                !dockEl.innerHTML.includes('era-nudge-btn'),
              'Mobile Era dock must render #act-era-year-edit + #era-mobile-year-editor without .era-nudge-btn'
            );
            fakeTimeouts.clear();
            trackStub.dispatch('pointerdown', {
              pointerType: 'touch',
              clientX: 300,
              clientY: 715,
              cancelable: true,
              pointerId: 5,
            });
            assert.strictEqual(fakeTimeouts.size, 1, 'Touch pointerdown must schedule 350ms hold-zoom timer');
            const holdZoomFn = Array.from(fakeTimeouts.values())[0];
            fakeTimeouts.clear();
            holdZoomFn();
            assert(
              qCtrl.challenge._rulerView.end - qCtrl.challenge._rulerView.start < 0.2,
              'Touch hold 350ms must zoom Era ruler ~8x'
            );
            assert(
              viewportStub.classList.contains('is-hold-zoom') && mobBubbleStub.classList.contains('is-hold-zoom'),
              'Touch hold zoom must mark viewport & mobile bubble with .is-hold-zoom'
            );
            trackStub.dispatch('pointerup', { pointerType: 'touch', pointerId: 5 });
            assert.strictEqual(
              qCtrl.challenge._rulerView.start,
              0,
              'Touch pointerup after hold-zoom must restore _rulerView.start to 0'
            );
            assert.strictEqual(
              qCtrl.challenge._rulerView.end,
              1,
              'Touch pointerup after hold-zoom must restore _rulerView.end to 1'
            );
            assert.strictEqual(
              viewportStub.classList.contains('is-hold-zoom'),
              false,
              'Touch pointerup must clear .is-hold-zoom'
            );

            // 5) Mobile inline year editor (#act-era-year-edit -> BCE toggle + submit + Escape dismiss)
            qCtrl._setEraGuessYear(618);
            mobBubbleStub.onclick();
            assert.strictEqual(
              dockEl.classList.contains('is-era-mobile-year-editing'),
              true,
              'Clicking #act-era-year-edit must open mobile year editor'
            );
            assert.strictEqual(
              qCtrl._dismissTopOverlay(),
              true,
              '_dismissTopOverlay must consume Escape when mobile year editor is open'
            );
            assert.strictEqual(
              dockEl.classList.contains('is-era-mobile-year-editing'),
              false,
              '_dismissTopOverlay must close #era-mobile-year-editor'
            );
            assert(qCtrl.challenge, '_dismissTopOverlay must keep Era challenge open after closing mobile year editor');
            mobBubbleStub.onclick();
            assert.strictEqual(mobInpStub.value, '618');
            assert.strictEqual(mobEraBtnStub.textContent, '公元');
            mobEraBtnStub.onclick();
            assert.strictEqual(mobEraBtnStub.textContent, '公元前', 'Clicking era toggle must switch to BCE');
            mobInpStub.value = '202';
            mobFormStub.dispatch('submit');
            assert.strictEqual(qCtrl.challenge.guessYear, -202, 'Submitting mobile editor with BCE+202 must set -202');
            assert.strictEqual(
              dockEl.classList.contains('is-era-mobile-year-editing'),
              false,
              'Submitting mobile year editor must close editor'
            );

            // 5b) Tablet layout (vw = 768) renders #act-era-year-edit + full band labels
            sandbox.window.innerWidth = 768;
            qCtrl._renderEraDock();
            const tabletHtml = dockEl.innerHTML;
            assert(
              tabletHtml.includes('id="act-era-year-edit"') &&
                tabletHtml.includes('id="era-mobile-year-editor"') &&
                !tabletHtml.includes('class="era-year-stepper"') &&
                tabletHtml.includes('>战国<'),
              'Tablet Era dock (768px) must render #act-era-year-edit + #era-mobile-year-editor with non-narrow band labels'
            );

            // 6) Keyboard ArrowLeft/ArrowRight ±1 / Shift ±10 & post-answer Enter shortcut
            qCtrl.challenge.guessYear = 800;
            assert.strictEqual(
              qCtrl._handleEraQuizKeydown(createMockEvent({ key: 'ArrowRight', shiftKey: false })),
              true
            );
            assert.strictEqual(qCtrl.challenge.guessYear, 801, 'ArrowRight must shift +1 year');
            assert.strictEqual(
              qCtrl._handleEraQuizKeydown(createMockEvent({ key: 'ArrowLeft', shiftKey: true })),
              true
            );
            assert.strictEqual(qCtrl.challenge.guessYear, 791, 'Shift+ArrowLeft must shift -10 years');

            let submitClicked = false;
            submitBtnStub.onclick = () => { submitClicked = true; };
            qCtrl.challenge.answered = true;
            assert.strictEqual(
              qCtrl._handleEraQuizKeydown(createMockEvent({ key: 'Enter' })),
              true,
              '_handleEraQuizKeydown Enter after answering must advance via #act-era-dock-submit'
            );
            assert.strictEqual(submitClicked, true, 'Post-answer Enter must click #act-era-dock-submit');
            qCtrl.challenge.answered = false;
          } finally {
            Object.assign(sandbox, savedTimers);
            sandbox.window.innerWidth = savedEraWidth;
            dockEl.querySelector = origDockQS;
            dockEl.querySelectorAll = origDockQSA;
          }
        }

        assert.strictEqual(
          getQuizEl('viewport-frame').classList.contains('is-era-challenge'),
          true,
          `#viewport-frame must carry is-era-challenge (${loc})`
        );
        assert.strictEqual(
          getQuizEl('scrubber-dock').classList.contains('is-era-hidden'),
          true,
          `#scrubber-dock must hide during Era Quiz (${loc})`
        );
        assert.strictEqual(
          getQuizEl('era-quiz-dock').classList.contains('is-hidden'),
          false,
          `#era-quiz-dock must show during Era Quiz (${loc})`
        );

        qCtrl._revealEraHint();
        assert.strictEqual(qCtrl.challenge.hintUsed, true, `Hint flag not set (${loc})`);
        assert.strictEqual(
          getQuizEl('challenge-era-hint-box').classList.contains('is-hidden'),
          false,
          `Hint box must show after clicking hint (${loc})`
        );

        qCtrl._setEraRulerView(0.2, 0.45);
        qCtrl.challenge.guessYear = qCtrl.challenge.deck[0].focusYear;
        qCtrl._evaluateEraGuess();
        assert.strictEqual(qCtrl.challenge.answered, true);
        assert.strictEqual(qCtrl.challenge._rulerView.start, 0, `_evaluateEraGuess must reset _rulerView.start (${loc})`);
        assert.strictEqual(qCtrl.challenge._rulerView.end, 1, `_evaluateEraGuess must reset _rulerView.end (${loc})`);
        assert.strictEqual(qCtrl.challenge.lastPts, 15, `Exact hit with hint must score 15 (${loc})`);
        assert.strictEqual(
          getQuizEl('viewport-frame').classList.contains('is-challenge-answered'),
          true,
          `Reveal must add is-challenge-answered (${loc})`
        );

        qCtrl._finishEraChallenge();
        assert.strictEqual(qCtrl.challenge.finished, true);
        assert.strictEqual(
          getQuizEl('era-quiz-dock').classList.contains('is-hidden'),
          true,
          `#era-quiz-dock must hide on finish (${loc})`
        );
        assert.strictEqual(
          getQuizEl('challenge-era-recap').classList.contains('is-hidden'),
          false,
          `#challenge-era-recap must show on finish (${loc})`
        );

        const eraPosterData = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
        assert.strictEqual(eraPosterData.variant, 'era');
        assert.strictEqual(eraPosterData.total, 15);
        assert.strictEqual(eraPosterData.items.length, 1);
        assert.strictEqual(
          eraPosterData.sealText,
          qCtrl._zh('国子监生'),
          `Era poster must use Ming Hanlin seal system (${loc})`
        );
        if (loc === 'zh') {
          const posterCode = fs.readFileSync(path.join(JS_DIR, 'quiz_poster.js'), 'utf8');
          assert(
            posterCode.includes("deanchen.me/jiangshan-map/?quiz=era"),
            'Era poster must advertise ?quiz=era share URL'
          );
          const eraMatch = posterCode.match(/const QR_MATRIX_ERA = \[([\s\S]*?)\];/);
          assert(eraMatch, 'QR_MATRIX_ERA must be defined in js/quiz_poster.js');
          const qrRows = (eraMatch[1].match(/'([01]{29})'/g) || []).map((s) => s.slice(1, -1));
          assert.strictEqual(qrRows.length, 29, 'QR_MATRIX_ERA must be 29x29');
          const gfMul = (a, b) => {
            let r = 0;
            for (let i = 7; i >= 0; i--) {
              r = (r << 1) ^ ((r >> 7) * 0x11d);
              if ((b >> i) & 1) r ^= a;
            }
            return r;
          };
          const gfPow = (e) => {
            let r = 1;
            for (let i = 0; i < e; i++) r = gfMul(r, 2);
            return r;
          };
          const g = qrRows.map((r) => Array.from(r, Number));
          const f1Coords = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
          let fb = 0;
          for (const [r, c] of f1Coords) fb = (fb << 1) | g[r][c];
          const fUn = fb ^ 0x5412;
          let rem = fUn;
          for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
          assert.strictEqual(rem, 0, 'QR_MATRIX_ERA BCH format must verify');
          const maskIdx = (fUn >> 10) & 7;
          const maskFn = [
            (r, c) => (r + c) % 2 === 0,
            (r, c) => r % 2 === 0,
            (r, c) => c % 3 === 0,
            (r, c) => (r + c) % 3 === 0,
            (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
            (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
            (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
            (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
          ][maskIdx];
          const isFunc = Array.from({ length: 29 }, () => new Array(29).fill(false));
          for (const [r0, c0] of [[0,0],[0,22],[22,0]]) {
            for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
              if (r0 + dr >= 0 && r0 + dr < 29 && c0 + dc >= 0 && c0 + dc < 29) isFunc[r0 + dr][c0 + dc] = true;
            }
          }
          for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) isFunc[22 + dr][22 + dc] = true;
          for (let i = 0; i < 29; i++) { isFunc[6][i] = true; isFunc[i][6] = true; }
          for (const [r, c] of f1Coords) isFunc[r][c] = true;
          for (const [r, c] of [[28,8],[27,8],[26,8],[25,8],[24,8],[23,8],[22,8],[8,21],[8,22],[8,23],[8,24],[8,25],[8,26],[8,27],[8,28]]) isFunc[r][c] = true;
          isFunc[21][8] = true;
          const bits = [];
          for (let right = 28; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            const up = ((right + 1) & 2) === 0;
            for (let v = 0; v < 29; v++) {
              const r = up ? 28 - v : v;
              for (let j = 0; j < 2; j++) {
                const c = right - j;
                if (!isFunc[r][c]) bits.push(g[r][c] ^ (maskFn(r, c) ? 1 : 0));
              }
            }
          }
          const cws = [];
          for (let i = 0; i < 560; i += 8) {
            let val = 0;
            for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
            cws.push(val);
          }
          for (let sIdx = 0; sIdx < 15; sIdx++) {
            const a = gfPow(sIdx);
            let syn = 0;
            for (const b of cws) syn = gfMul(syn, a) ^ b;
            assert.strictEqual(syn, 0, `QR_MATRIX_ERA RS syndrome ${sIdx} must be zero`);
          }
          const msgLen = ((cws[0] & 0xf) << 4) | ((cws[1] >> 4) & 0xf);
          const msgBytes = [];
          for (let i = 0; i < msgLen; i++) msgBytes.push(((cws[1 + i] & 0xf) << 4) | ((cws[2 + i] >> 4) & 0xf));
          assert.strictEqual(
            Buffer.from(msgBytes).toString('utf8'),
            'https://deanchen.me/jiangshan-map/?quiz=era',
            'QR_MATRIX_ERA must decode to ?quiz=era URL'
          );
        }

        // Verify recap pill click clears _preChallengeView and calls stopChallenge(false) before jumpToYear
        {
          const lateWudai = qCtrl.dynasties.find((d) => d.key === 'wudai');
          const latePhase = lateWudai.phases.length - 1;
          const bounds = qCtrl._getEraPhaseBounds(lateWudai, latePhase);
          const focusYear = Math.round((bounds.startYear + bounds.endYear) / 2);
          assert.strictEqual(focusYear, 960, `Fixture must straddle the 960 boundary (${loc})`);
          qCtrl.challenge.history = [{
            dynasty: lateWudai, focusYear, ...bounds, errYears: 0, pts: 20,
          }];
          const pillStub = { dataset: {}, onclick: null };
          const recapEl = getQuizEl('challenge-era-recap');
          const origRecapQSA = recapEl.querySelectorAll;
          recapEl.querySelectorAll = () => {
            pillStub.dataset.year = recapEl.innerHTML.match(/class="era-recap-pill" data-year="(-?\d+)"/)?.[1];
            return [pillStub];
          };
          qCtrl._finishEraChallenge();
          assert.strictEqual(pillStub.dataset.year, '959', `Recap must target the Five Dynasties map shown in the round (${loc})`);
          const yearLabel = loc === 'en' ? '959 CE' : '959年';
          assert.ok(recapEl.innerHTML.includes(yearLabel), `Recap label must match its map link (${loc})`);
          assert.ok(qCtrl._formatEraChallengeFinishSummary().includes(yearLabel), `Finish summary must use the displayed map year (${loc})`);
          const boundaryPoster = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
          assert.strictEqual(boundaryPoster.best.focusYear, 959, `Poster must use the displayed map year (${loc})`);
          assert.strictEqual(qCtrl.challenge.history[0].focusYear, 960, `Scoring input must stay unchanged (${loc})`);
          assert.strictEqual(typeof pillStub.onclick, 'function', `Recap pill must bind onclick (${loc})`);
          let stopArg = 'unset';
          let jumpedYr = null;
          const origStop = qCtrl.stopChallenge.bind(qCtrl);
          const origJump = qCtrl.jumpToYear.bind(qCtrl);
          qCtrl.stopChallenge = (keep) => {
            stopArg = keep;
            return origStop(keep);
          };
          qCtrl.jumpToYear = (y) => {
            jumpedYr = y;
            return origJump(y);
          };
          qCtrl._preChallengeView = { year: -221, camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 } };
          pillStub.onclick();
          assert.strictEqual(qCtrl._preChallengeView, null, `Recap pill must clear _preChallengeView (${loc})`);
          assert.strictEqual(stopArg, false, `Recap pill must call stopChallenge(false) (${loc})`);
          assert.strictEqual(
            jumpedYr,
            959,
            `Recap pill jumpToYear must land on the round's displayed map year (${loc})`
          );
          qCtrl.stopChallenge = origStop;
          qCtrl.jumpToYear = origJump;
          recapEl.querySelectorAll = origRecapQSA;
        }

        qCtrl.stopChallenge();
        assert.strictEqual(qCtrl.challenge, null);
        assert.strictEqual(
          getQuizEl('viewport-frame').dataset.eraShift,
          undefined,
          `stopChallenge must clear dataset.eraShift (${loc})`
        );
        assert.strictEqual(
          getQuizEl('viewport-frame').classList.contains('is-era-challenge'),
          false,
          `stopChallenge must clear is-era-challenge (${loc})`
        );
        assert.strictEqual(
          getQuizEl('scrubber-dock').classList.contains('is-era-hidden'),
          false,
          `stopChallenge must restore #scrubber-dock (${loc})`
        );
        assert.strictEqual(
          getQuizEl('era-quiz-dock').classList.contains('is-hidden'),
          true,
          `stopChallenge must hide #era-quiz-dock (${loc})`
        );
      }
    }
    // Verify smooth intermediate distance scoring (~140 km -> 17..19 pts; >750 km -> 0 pts)
    qCtrl.locale = 'zh';
    qCtrl.startChallenge();
    const c0 = qCtrl.challenge.deck[0].settlement.coord;
    const [midX, midY] = qCtrl.projector.toScreen(c0[0], c0[1] + 1.26);
    qCtrl._evaluateLocateClick(midX, midY);
    assert(
      qCtrl.challenge.lastKm >= 120 &&
        qCtrl.challenge.lastKm <= 160 &&
        qCtrl.challenge.lastPts >= 17 &&
        qCtrl.challenge.lastPts <= 19,
      `Expected smooth intermediate score 17..19 near 140 km, got ${qCtrl.challenge.lastKm} km / ${qCtrl.challenge.lastPts} pts`
    );
    qCtrl.challenge.answered = false;
    qCtrl.challenge.index = 1;
    const c1 = qCtrl.challenge.deck[1].settlement.coord;
    const [farX, farY] = qCtrl.projector.toScreen(c1[0] + 10, c1[1] + 6);
    qCtrl._evaluateLocateClick(farX, farY);
    assert.strictEqual(
      qCtrl.challenge.lastPts,
      0,
      `Expected distant miss (>750 km) to score 0, got ${qCtrl.challenge.lastKm} km / ${qCtrl.challenge.lastPts} pts`
    );
    const multiData = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
    assert(
      multiData.best &&
        multiData.worst &&
        multiData.worst.km > multiData.best.km &&
        multiData.sealText === '江湖行客',
      `Expected multi-round poster data to track best/worst/sealText, got ${JSON.stringify(multiData)}`
    );
    // A round must open on a year in which its place is still on the map
    // (the map hides a settlement once year >= vanish).
    qCtrl.locale = 'zh';
    qCtrl.startChallenge();
    for (const pick of qCtrl._challengeBaseTiers.flat()) {
      const s = pick.settlement;
      if (s.vanish === undefined) continue;
      qCtrl.challenge.deck = [pick];
      qCtrl.challenge.index = 0;
      qCtrl.presentChallengeRound();
      assert(
        qCtrl.year < s.vanish && (s.appear === undefined || qCtrl.year >= s.appear),
        `Quiz round for "${s.ancient}" (${pick.dynasty.key}) vanishes in ${s.vanish} but opens on ${qCtrl.year}`
      );
    }

    // Pinpoint Quiz reverse-lookup ("你的落点") across settlement, polity/region, sea, and bullseye
    qCtrl.provinces = provinces;
    const tangChangan = tangDyn.settlements.find((s) => s.ancient === '长安');
    assert(tangChangan, 'Expected Tang Chang\'an settlement for quiz reverse-lookup test');
    qCtrl.locale = 'zh';
    qCtrl.startChallenge();
    qCtrl.challenge.deck = [{ dynasty: tangDyn, settlement: tangChangan, tier: 0 }];
    qCtrl.challenge.index = 0;
    qCtrl.presentChallengeRound();

    // 1. Clicking Luoyang on a Chang'an question -> shows Luoyang in zh, en, zh-tw
    const [lyX, lyY] = qCtrl.projector.toScreen(112.45, 34.62);
    qCtrl._evaluateLocateClick(lyX, lyY);
    const verdictHtmlZh = getQuizEl('challenge-verdict').innerHTML;
    assert(
      verdictHtmlZh.includes('你的落点：') && verdictHtmlZh.includes('洛阳'),
      `Expected ZH guess place to mention 洛阳, got: ${verdictHtmlZh}`
    );
    qCtrl.locale = 'en';
    qCtrl._renderChallengeAnsweredVerdict();
    const verdictHtmlEn = getQuizEl('challenge-verdict').innerHTML;
    assert(
      verdictHtmlEn.includes('Your pin:') && verdictHtmlEn.includes('Luoyang'),
      `Expected EN guess place to mention Luoyang, got: ${verdictHtmlEn}`
    );
    qCtrl.locale = 'zh-tw';
    qCtrl._renderChallengeAnsweredVerdict();
    const verdictHtmlTw = getQuizEl('challenge-verdict').innerHTML;
    assert(
      verdictHtmlTw.includes('你的落點：') && verdictHtmlTw.includes('洛陽'),
      `Expected ZH-TW guess place to mention 洛陽, got: ${verdictHtmlTw}`
    );

    // 2. Clicking deep inside Tibetan Plateau far from settlements -> polity + compass sub-region
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [tibetX, tibetY] = qCtrl.projector.toScreen(85.0, 32.0);
    qCtrl._evaluateLocateClick(tibetX, tibetY);
    const tibetVerdictZh = getQuizEl('challenge-verdict').innerHTML;
    assert(
      tibetVerdictZh.includes('吐蕃境内（今西藏西部）'),
      `Expected Western Tibet click to resolve 吐蕃境内（今西藏西部）, got: ${tibetVerdictZh}`
    );
    qCtrl.locale = 'en';
    qCtrl._renderChallengeAnsweredVerdict();
    const tibetVerdictEn = getQuizEl('challenge-verdict').innerHTML;
    assert(
      tibetVerdictEn.includes('Tibetan Empire territory (western Tibet)'),
      `Expected Western Tibet EN click to resolve western Tibet, got: ${tibetVerdictEn}`
    );

    // 2b. Clicking Nagqu in northern Tibet -> polity + modern prefecture-level city
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [nagquX, nagquY] = qCtrl.projector.toScreen(92.1, 31.5);
    qCtrl._evaluateLocateClick(nagquX, nagquY);
    assert(
      getQuizEl('challenge-verdict').innerHTML.includes('吐蕃境内（今西藏那曲）'),
      `Expected Nagqu click to resolve 吐蕃境内（今西藏那曲）, got: ${getQuizEl('challenge-verdict').innerHTML}`
    );
    qCtrl.locale = 'en';
    qCtrl._renderChallengeAnsweredVerdict();
    assert(
      getQuizEl('challenge-verdict').innerHTML.includes('Tibetan Empire territory (Nagqu, Tibet)'),
      `Expected Nagqu EN click to resolve Nagqu, Tibet, got: ${getQuizEl('challenge-verdict').innerHTML}`
    );

    // 2c. Mainland circuit·prefecture + modern city (Hubei Enshi in Tang)
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [enshiX, enshiY] = qCtrl.projector.toScreen(109.5, 30.3);
    qCtrl._evaluateLocateClick(enshiX, enshiY);
    const enshiVerdict = getQuizEl('challenge-verdict').innerHTML;
    assert(
      enshiVerdict.includes('黔中道') && enshiVerdict.includes('恩施'),
      `Expected Enshi click to resolve 黔中道 and 恩施, got: ${enshiVerdict}`
    );

    // 2d. Neighbor country deduplication & zero nested parens (Kyoto & Pyongyang in Tang)
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [kyotoX, kyotoY] = qCtrl.projector.toScreen(135.7, 35.0);
    qCtrl._evaluateLocateClick(kyotoX, kyotoY);
    const kyotoVerdict = getQuizEl('challenge-verdict').innerHTML;
    assert(
      kyotoVerdict.includes('日本') && !kyotoVerdict.includes('（今日本）'),
      `Expected Kyoto click not to duplicate （今日本）, got: ${kyotoVerdict}`
    );
    qCtrl.locale = 'en';
    qCtrl.challenge.answered = false;
    const [pyX, pyY] = qCtrl.projector.toScreen(125.7, 39.0);
    qCtrl._evaluateLocateClick(pyX, pyY);
    const pyGuessText = qCtrl._describeLocateGuess(
      [125.7, 39.0],
      qCtrl.challenge.deck[0],
      1500
    );
    assert(
      pyGuessText.includes('Silla territory (Korea)') && !pyGuessText.includes('(('),
      `Expected Pyongyang EN guess without nested parens, got: ${pyGuessText}`
    );

    // 2e. Clicking right on Weinan [109.54, 34.26] (56 km E of Chang'an) -> 渭南, not across-mountain 商州
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [wnX, wnY] = qCtrl.projector.toScreen(109.54, 34.26);
    qCtrl._evaluateLocateClick(wnX, wnY);
    const wnVerdict = getQuizEl('challenge-verdict').innerHTML;
    assert(
      wnVerdict.includes('渭南') && !wnVerdict.includes('商州'),
      `Expected Weinan click to resolve 渭南 instead of across-mountain 商州, got: ${wnVerdict}`
    );

    // 2f. Western Han Lelang [125.7, 39.0] -> flat parens without nesting, EN without double spaces
    const xihanDynTest = dynasties.find((d) => d.key === 'xihan');
    const lelangPick = { dynasty: xihanDynTest, settlement: xihanDynTest.settlements[0], tier: 0 };
    qCtrl.year = xihanDynTest.focusYear;
    qCtrl.locale = 'zh';
    const lelangZh = qCtrl._describeLocateGuess([125.3, 39.0], lelangPick, 900);
    qCtrl.locale = 'en';
    const lelangEn = qCtrl._describeLocateGuess([125.3, 39.0], lelangPick, 900);
    assert(
      lelangZh.includes('平壤·朝鲜') && !/（[^）]*（/.test(lelangZh),
      `Expected flattened ZH paren for Lelang, got: ${lelangZh}`
    );
    assert(
      lelangEn.includes('Pyongyang, Korea') && !lelangEn.includes('  ') && !/\([^)]*\(/.test(lelangEn),
      `Expected flattened EN paren for Lelang, got: ${lelangEn}`
    );

    // 3. Clicking open sea -> 海域 / Offshore; inland outside realms -> 境外 / Outside realms
    qCtrl.year = 741;
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [seaX, seaY] = qCtrl.projector.toScreen(132.0, 24.0);
    qCtrl._evaluateLocateClick(seaX, seaY);
    assert(
      getQuizEl('challenge-verdict').innerHTML.includes('你的落点：海域<'),
      `Expected offshore ZH fallback 海域, got: ${getQuizEl('challenge-verdict').innerHTML}`
    );
    qCtrl.locale = 'en';
    qCtrl._renderChallengeAnsweredVerdict();
    assert(
      getQuizEl('challenge-verdict').innerHTML.includes('Your pin: Offshore<'),
      `Expected offshore EN fallback Offshore, got: ${getQuizEl('challenge-verdict').innerHTML}`
    );
    const suiDynTest = dynasties.find((d) => d.key === 'sui');
    const suiPick = { dynasty: suiDynTest, settlement: suiDynTest.settlements[0], tier: 0 };
    qCtrl.year = suiDynTest.focusYear;
    qCtrl.locale = 'zh';
    const mnZh = qCtrl._describeLocateGuess([98.0, 51.0], suiPick, 1800);
    assert.strictEqual(mnZh, '今蒙古国境内', `Expected Mongolia ZH label 今蒙古国境内, got: ${mnZh}`);
    const inlandZh = qCtrl._describeLocateGuess([100.0, 64.0], suiPick, 2800);
    qCtrl.locale = 'en';
    const inlandEn = qCtrl._describeLocateGuess([100.0, 64.0], suiPick, 2800);
    assert.strictEqual(inlandZh, '境外', `Expected inland outside-realms ZH fallback 境外, got: ${inlandZh}`);
    assert.strictEqual(inlandEn, 'Outside realms', `Expected inland outside-realms EN fallback, got: ${inlandEn}`);

    // 4. Bullseye click (<= 30 km) -> omit redundant guess place line
    qCtrl.year = 741;
    qCtrl.locale = 'zh';
    qCtrl.challenge.answered = false;
    const [caX, caY] = qCtrl.projector.toScreen(...tangChangan.coord);
    qCtrl._evaluateLocateClick(caX, caY);
    assert.strictEqual(
      getQuizEl('challenge-verdict').innerHTML.includes('challenge-guess-place'),
      false,
      `Expected bullseye click not to render .challenge-guess-place, got: ${getQuizEl('challenge-verdict').innerHTML}`
    );

    // 5. Daily Shared Round (今日同卷): deterministic across locales, resume, score lock & free play
    {
      const savedLs = sandbox.localStorage;
      const lsStore = new Map();
      sandbox.localStorage = {
        getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
        setItem: (k, v) => lsStore.set(k, String(v)),
        removeItem: (k) => lsStore.delete(k),
      };
      try {
        qCtrl._dailyDateOverride = '2026-12-13';
        const locateSnapshots = {};
        for (const loc of ['zh', 'zh-tw', 'en']) {
          qCtrl.locale = loc;
          locateSnapshots[loc] = qCtrl
            ._buildDailyLocateDeck('2026-12-13')
            .map((p) => p.stableUid);
        }
        assert.deepStrictEqual(
          locateSnapshots.zh,
          locateSnapshots['zh-tw'],
          'Daily Locate deck must match between zh and zh-tw'
        );
        assert.deepStrictEqual(
          locateSnapshots.zh,
          locateSnapshots.en,
          'Daily Locate deck must match between zh and en'
        );
        assert.strictEqual(locateSnapshots.zh.length, 5, 'Daily Locate deck must have 5 rounds');

        const nextLocate = qCtrl
          ._buildDailyLocateDeck('2026-12-14')
          .map((p) => p.stableUid);
        const overlapLocate = nextLocate.filter((u) => locateSnapshots.zh.includes(u));
        assert.strictEqual(
          overlapLocate.length,
          0,
          `Consecutive daily Locate decks must not overlap, got: ${JSON.stringify(overlapLocate)}`
        );

        // Lifecycle: fresh popover -> start Daily Locate -> answer 2 -> exit -> resume at Q3 -> Q5 pending -> direct Free Play
        qCtrl.locale = 'zh';
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-locate').textContent,
          '今日同卷',
          `Expected fresh Locate badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
        );
        assert(
          getQuizEl('badge-quiz-locate').className.includes('is-open'),
          'Expected fresh Locate badge class is-open'
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-locate').textContent,
          '点图辨古地名',
          `Expected fresh Locate subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
        );
        assert.strictEqual(
          getQuizEl('txt-quiz-daily-meta').textContent,
          '全网同 5 题',
          `Expected fresh daily meta, got: ${getQuizEl('txt-quiz-daily-meta').textContent}`
        );
        assert.strictEqual(
          getQuizEl('txt-quiz-daily-head').classList.contains('is-all-done'),
          false,
          'Fresh daily header must not have is-all-done'
        );

        // Explicit freePractice before finishing Daily must not touch Daily progress or lock score
        qCtrl.startChallenge({ freePractice: true });
        assert.strictEqual(qCtrl.challenge.isDaily, false, 'Explicit freePractice before Daily must run as Free Play');
        assert.strictEqual(
          getQuizEl('challenge-mode-tag').textContent,
          '自由练习',
          `Expected Free Play mode tag, got: ${getQuizEl('challenge-mode-tag').textContent}`
        );
        assert(
          getQuizEl('challenge-card').classList.contains('is-free-challenge') &&
            !getQuizEl('challenge-card').classList.contains('is-daily-challenge'),
          'Expected #challenge-card.is-free-challenge for Free Play'
        );
        qCtrl.stopChallenge();
        assert.strictEqual(qCtrl._readDailyProgress('locate', '2026-12-13'), null);

        qCtrl.startChallenge();
        assert.strictEqual(qCtrl.challenge.isDaily, true, 'First Locate round of day must be Daily');
        assert.strictEqual(
          getQuizEl('challenge-mode-tag').textContent,
          '今日同卷 · 12.13',
          `Expected Daily mode tag on Q1, got: ${getQuizEl('challenge-mode-tag').textContent}`
        );
        assert(
          getQuizEl('challenge-card').classList.contains('is-daily-challenge') &&
            !getQuizEl('challenge-card').classList.contains('is-free-challenge'),
          'Expected #challenge-card.is-daily-challenge for Daily'
        );
        assert.strictEqual(
          getQuizEl('challenge-step').textContent,
          '第 1 / 5 题',
          `Expected step pill 第 1 / 5 题 on Q1, got: ${getQuizEl('challenge-step').textContent}`
        );
        for (let r = 0; r < 2; r++) {
          const [rx, ry] = qCtrl.projector.toScreen(...qCtrl.challenge.deck[r].settlement.coord);
          qCtrl._evaluateLocateClick(rx, ry);
          qCtrl.challenge.index++;
          if (qCtrl.challenge.index < qCtrl.challenge.deck.length) {
            qCtrl.presentChallengeRound();
          }
        }
        qCtrl.stopChallenge();
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-locate').textContent,
          '续答 3/5',
          `Expected mid-game resume badge after Q2 exit, got: ${getQuizEl('badge-quiz-locate').textContent}`
        );
        assert(
          getQuizEl('badge-quiz-locate').className.includes('is-resume'),
          'Expected mid-game badge class is-resume'
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-locate').textContent,
          '已答 2/5',
          `Expected mid-game resume subtitle after Q2 exit, got: ${getQuizEl('sub-quiz-locate').textContent}`
        );
        qCtrl.locale = 'en';
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-locate').textContent,
          'Q3/5',
          `Expected EN mid-game resume badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-locate').textContent,
          '2/5 done',
          `Expected EN mid-game resume subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
        );
        qCtrl.locale = 'zh';

        qCtrl.startChallenge();
        assert.strictEqual(qCtrl.challenge.isDaily, true);
        assert.strictEqual(qCtrl.challenge.index, 2, 'Re-entering unfinished Daily must resume at index 2');
        assert.strictEqual(qCtrl.challenge.score, 40, 'Resumed Daily must preserve score 40');
        for (let r = 2; r < 5; r++) {
          const [rx, ry] = qCtrl.projector.toScreen(...qCtrl.challenge.deck[r].settlement.coord);
          qCtrl._evaluateLocateClick(rx, ry);
          if (r === 4) {
            const progOnQ5 = qCtrl._readDailyProgress('locate', '2026-12-13');
            assert.strictEqual(
              progOnQ5 && progOnQ5.index,
              5,
              'Answering Q5 of Daily Locate must persist index=5 progress immediately'
            );
            assert.strictEqual(
              progOnQ5 && progOnQ5.score,
              100,
              'Answering Q5 of Daily Locate must persist Q5 score=100 immediately'
            );
            assert.strictEqual(
              qCtrl._readDailyRecord('locate', '2026-12-13'),
              null,
              'Daily Locate done record must lock when entering finish card rather than before Q5 reveal closes'
            );
          }
          qCtrl.challenge.index++;
          if (r < 4) qCtrl.presentChallengeRound();
        }
        // Simulate accidental close on Q5 reveal before clicking View Score -> popover shows Result, re-entry opens finish card
        qCtrl.stopChallenge();
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-locate').textContent,
          '看成绩',
          `Expected Q5 pending-finish badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-locate').textContent,
          '5 题已答完',
          `Expected Q5 pending-finish subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
        );
        qCtrl.startChallenge();
        assert.strictEqual(qCtrl.challenge.isDaily, true, 'Re-entering Q5 pending-finish must land on Daily finish card');
        assert.strictEqual(qCtrl.challenge.finished, true, 'Re-entering Q5 pending-finish must open finished state directly');
        assert.strictEqual(qCtrl.challenge.score, 100, 'Re-entering Q5 pending-finish must preserve score 100');
        assert.strictEqual(
          getQuizEl('challenge-result').classList.contains('is-hidden'),
          false,
          'Direct re-entry onto Locate finish card must unhide #challenge-result'
        );
        assert.strictEqual(
          getQuizEl('act-quiz-mobile-again').textContent,
          '自由练习',
          `Expected mobile dock next action on finished Daily to say 自由练习, got: ${getQuizEl('act-quiz-mobile-again').textContent}`
        );
        qCtrl.locale = 'en';
        qCtrl._syncChallengeMobileDock();
        assert.strictEqual(
          getQuizEl('act-quiz-mobile-again').textContent,
          'Free Play',
          `Expected EN mobile dock next action on finished Daily to say Free Play, got: ${getQuizEl('act-quiz-mobile-again').textContent}`
        );
        qCtrl.locale = 'zh';
        const lockedAfterReentry = qCtrl._readDailyRecord('locate', '2026-12-13');
        assert.strictEqual(
          lockedAfterReentry && lockedAfterReentry.score,
          100,
          'Landing on Locate finish card must lock Daily done record'
        );
        assert.strictEqual(
          qCtrl._readDailyProgress('locate', '2026-12-13'),
          null,
          'Locking Daily Locate done record must clear progress'
        );
        assert.strictEqual(
          getQuizEl('challenge-step').textContent,
          '已完赛',
          `Expected finished Daily step label, got: ${getQuizEl('challenge-step').textContent}`
        );
        assert.strictEqual(
          getQuizEl('challenge-mode-tag').textContent,
          '今日同卷 · 12.13',
          `Expected finished Daily mode tag, got: ${getQuizEl('challenge-mode-tag').textContent}`
        );
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-locate').textContent,
          '今日 100分',
          `Expected completed Locate badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
        );
        assert(
          getQuizEl('badge-quiz-locate').className.includes('is-done'),
          'Expected completed badge class is-done'
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-locate').textContent,
          '自由练习 · 随机 5 题',
          `Expected completed Locate subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
        );
        qCtrl.locale = 'en';
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-locate').textContent,
          'Today 100',
          `Expected EN completed Locate badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-locate').textContent,
          'Free play · Random 5',
          `Expected EN completed Locate subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
        );
        qCtrl.locale = 'zh';

        // Re-rendering finished Daily Locate card on locale toggle (en / zh-tw) must NOT self-demote to Free Play
        assert.strictEqual(
          qCtrl.challenge._dailyRecorded,
          true,
          'Finished Daily Locate session must mark _dailyRecorded'
        );
        for (const locCheck of ['en', 'zh-tw']) {
          qCtrl.locale = locCheck;
          qCtrl._finishChallenge();
          assert.strictEqual(
            qCtrl.challenge.isDaily,
            true,
            `Re-rendering finished Daily Locate under locale=${locCheck} must preserve isDaily=true`
          );
          assert.strictEqual(
            qCtrl.challenge.dailyDate,
            '2026-12-13',
            `Re-rendering finished Daily Locate under locale=${locCheck} must preserve dailyDate`
          );
          if (locCheck === 'en') {
            assert(
              getQuizEl('challenge-question').innerHTML.includes('Daily complete!'),
              `Expected EN Daily complete copy after locale switch, got: ${getQuizEl('challenge-question').innerHTML}`
            );
          }
          assert.strictEqual(
            sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl).isDaily,
            true,
            `Poster built after locale=${locCheck} switch on finished Daily Locate must stay Daily`
          );
        }
        qCtrl.locale = 'zh';
        qCtrl._finishChallenge();

        // Verify Daily Locate share text & poster render while on the finished Daily card
        const shareTextZh = qCtrl._formatQuizShareText();
        assert(
          shareTextZh.includes('今日同卷（2026.12.13）') &&
            shareTextZh.includes('100 / 100') &&
            shareTextZh.includes('● ● ● ● ●') &&
            shareTextZh.includes('最佳第 1 题') &&
            shareTextZh.includes('今日全网同 5 题，来比比地望：') &&
            shareTextZh.includes('?quiz=locate'),
          `Unexpected Daily Locate share text: ${shareTextZh}`
        );
        assert(
          !getQuizEl('challenge-verdict').innerHTML.includes('challenge-star-link') &&
            !getQuizEl('challenge-verdict').innerHTML.includes('github.com'),
          'Finished quiz card must omit the GitHub star link'
        );
        qCtrl.locale = 'zh-tw';
        const shareTextTw = qCtrl._formatQuizShareText();
        assert(
          shareTextTw.includes('最佳第 1 題') &&
            shareTextTw.includes('今日全網同 5 題，來比比地望：'),
          `Unexpected ZH-TW Daily Locate share text: ${shareTextTw}`
        );
        qCtrl.locale = 'zh';
        const firstAnc = qCtrl.challenge.deck[0].settlement.ancient;
        assert.strictEqual(
          shareTextZh.includes(firstAnc),
          false,
          `Share text must stay spoiler-free (leaked ${firstAnc})`
        );
        const dailyPoster = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
        assert.strictEqual(dailyPoster.isDaily, true);
        assert.strictEqual(dailyPoster.dailyDate, '2026-12-13');
        {
          const hasDoc = Object.prototype.hasOwnProperty.call(sandbox, 'document');
          const savedDoc = sandbox.document;
          const fakeCtx = new Proxy({}, {
            get(_, prop) {
              if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
              if (prop === 'measureText') return () => ({ width: 24 });
              return () => {};
            },
          });
          sandbox.document = {
            createElement: () => ({
              width: 0,
              height: 0,
              getContext: () => fakeCtx,
              toDataURL: () => 'data:image/png;base64,',
            }),
          };
          try {
            const zhRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
            assert.strictEqual(zhRender.data.isDaily, true);
            qCtrl.locale = 'zh-tw';
            const twRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
            assert.strictEqual(twRender.data.isDaily, true);
            qCtrl.locale = 'en';
            const enRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
            assert.strictEqual(enRender.data.isDaily, true);

            // Clustered vs wide-spread Locate Free Play framing smoke checks
            const savedChallenge = qCtrl.challenge;
            const mkLocateStub = (coords) => ({
              variant: 'locate',
              finished: true,
              score: 96,
              isDaily: false,
              dailyDate: '',
              deck: coords.map((coord, i) => ({
                dynasty: savedChallenge.deck[0].dynasty,
                settlement: { ancient: `城${i + 1}`, ancientEn: `City ${i + 1}`, coord },
              })),
              history: coords.map((coord, i) => ({
                dynasty: savedChallenge.deck[0].dynasty,
                settlement: { ancient: `城${i + 1}`, ancientEn: `City ${i + 1}`, coord },
                guess: [coord[0] + 0.12, coord[1] + 0.08],
                km: 14,
                pts: i === 0 ? 20 : 19,
              })),
            });
            qCtrl.locale = 'zh';
            qCtrl.challenge = mkLocateStub([
              [114.3, 34.8],
              [118.8, 32.1],
              [116.4, 39.9],
              [120.2, 30.3],
              [113.6, 34.7],
            ]);
            const clusteredRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
            assert.strictEqual(clusteredRender.data.items.length, 5);
            qCtrl.challenge = mkLocateStub([
              [75.9, 39.5],
              [126.6, 45.8],
              [113.3, 23.1],
              [104.1, 30.7],
              [118.8, 32.1],
            ]);
            const wideRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
            assert.strictEqual(wideRender.data.items.length, 5);
            qCtrl.challenge = savedChallenge;
          } finally {
            qCtrl.locale = 'zh';
            if (hasDoc) sandbox.document = savedDoc;
            else delete sandbox.document;
          }
        }

        // Subsequent play via startChallenge() without dailyReview switches to Free Play & does not overwrite locked score
        // Dual-tab anti-cheat: a stale second tab that opened Daily earlier must demote to Free Play on finish
        qCtrl.challenge = {
          variant: 'locate',
          deck: qCtrl._buildDailyLocateDeck('2026-12-13'),
          history: qCtrl._buildDailyLocateDeck('2026-12-13').map((p) => ({
            dynasty: p.dynasty,
            settlement: p.settlement,
            guess: p.settlement.coord,
            km: 0,
            pts: 20,
          })),
          index: 5,
          score: 100,
          answered: true,
          isDaily: true,
          dailyDate: '2026-12-13',
        };
        qCtrl._finishChallenge();
        assert.strictEqual(
          qCtrl.challenge.isDaily,
          false,
          'Dual-tab Locate finish after done record exists must demote to Free Play'
        );
        const [wx, wy] = qCtrl.projector.toScreen(132.0, 24.0);
        qCtrl.startChallenge();
        assert.strictEqual(qCtrl.challenge.isDaily, false, 'Second Locate round on same day must be free play');
        assert.strictEqual(getQuizEl('challenge-mode-tag').textContent, '自由练习');
        qCtrl._evaluateLocateClick(wx, wy);
        qCtrl._finishChallenge();
        const lockedDone = qCtrl._readDailyRecord('locate', '2026-12-13');
        assert.strictEqual(lockedDone && lockedDone.score, 100, 'Free play must not overwrite locked daily score');

        // Era Daily parity & finish
        const eraSnapshots = {};
        for (const loc of ['zh', 'zh-tw', 'en']) {
          qCtrl.locale = loc;
          eraSnapshots[loc] = qCtrl
            ._buildDailyEraDeck('2026-12-13')
            .map((r) => `${r.dynasty.key}:${r.phaseIdx}`);
        }
        assert.deepStrictEqual(eraSnapshots.zh, eraSnapshots['zh-tw'], 'Daily Era deck must match zh/zh-tw');
        assert.deepStrictEqual(eraSnapshots.zh, eraSnapshots.en, 'Daily Era deck must match zh/en');
        assert.strictEqual(eraSnapshots.zh.length, 5);

        qCtrl.locale = 'zh';
        qCtrl.startChallenge({ variant: 'era' });
        assert.strictEqual(qCtrl.challenge.isDaily, true, 'First Era round of day must be Daily');
        assert.strictEqual(
          getQuizEl('challenge-mode-tag').textContent,
          '今日同卷 · 12.13',
          `Expected Era Daily mode tag on Q1, got: ${getQuizEl('challenge-mode-tag').textContent}`
        );
        assert.strictEqual(
          getQuizEl('challenge-step').textContent,
          '第 1 / 5 题',
          `Expected Era step pill on Q1, got: ${getQuizEl('challenge-step').textContent}`
        );
        // Anti-cheat: reveal hint on Era Q1, exit, re-enter -> hintUsed must stay true & deduct -5
        qCtrl._revealEraHint();
        assert.strictEqual(qCtrl.challenge.hintUsed, true, 'Era Q1 hintUsed must be true');
        qCtrl.stopChallenge();
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-era').textContent,
          '今日同卷',
          'Q1 hint alone before answering Q1 must keep fresh 今日同卷 menu badge'
        );
        qCtrl.startChallenge({ variant: 'era' });
        assert.strictEqual(qCtrl.challenge.index, 0, 'Q1 hint exit must still resume at Q1');
        assert.strictEqual(
          qCtrl.challenge.hintUsed,
          true,
          'Anti-cheat: Era Q1 hintUsed must persist across exit/re-entry'
        );
        // Answer Q1 & Q2: verify Q1 keeps -5 penalty (score=15) & does NOT prematurely lock, then exit & resume at Q3
        qCtrl.challenge.guessYear = qCtrl.challenge.deck[0].focusYear;
        qCtrl._evaluateEraGuess();
        assert.strictEqual(
          qCtrl.challenge.score,
          15,
          `Era Q1 exact guess after persisted hint must score 15, got: ${qCtrl.challenge.score}`
        );
        assert.strictEqual(
          getQuizEl('challenge-step').textContent,
          '第 1 / 5 题',
          `Era Q1 answer must keep step label at 第 1 / 5 题, got: ${getQuizEl('challenge-step').textContent}`
        );
        assert.strictEqual(
          qCtrl._readDailyRecord('era', '2026-12-13'),
          null,
          'Era Q1 answer must not prematurely lock daily record'
        );
        qCtrl.challenge.index++;
        qCtrl.presentEraRound();
        assert.strictEqual(qCtrl.challenge.hintUsed, false, 'Q2 must start fresh without Q1 hintUsed');
        qCtrl.challenge.guessYear = qCtrl.challenge.deck[1].focusYear;
        qCtrl._evaluateEraGuess();
        qCtrl.stopChallenge();
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-era').textContent,
          '续答 3/5',
          `Expected Era mid-game resume badge, got: ${getQuizEl('badge-quiz-era').textContent}`
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-era').textContent,
          '已答 2/5',
          `Expected Era mid-game resume subtitle, got: ${getQuizEl('sub-quiz-era').textContent}`
        );

        qCtrl.startChallenge({ variant: 'era' });
        assert.strictEqual(qCtrl.challenge.isDaily, true);
        assert.strictEqual(qCtrl.challenge.index, 2, 'Re-entering unfinished Era Daily must resume at index 2');
        assert.strictEqual(qCtrl.challenge.score, 35, 'Resumed Era Daily must preserve score 35');
        for (let r = 2; r < 5; r++) {
          qCtrl.challenge.guessYear = qCtrl.challenge.deck[r].focusYear;
          qCtrl._evaluateEraGuess();
          if (r === 4) {
            const progEraQ5 = qCtrl._readDailyProgress('era', '2026-12-13');
            assert.strictEqual(
              progEraQ5 && progEraQ5.index,
              5,
              'Answering Q5 of Daily Era must persist index=5 progress immediately'
            );
            assert.strictEqual(
              progEraQ5 && progEraQ5.score,
              95,
              'Answering Q5 of Daily Era must persist score=95 immediately'
            );
            assert.strictEqual(
              qCtrl._readDailyRecord('era', '2026-12-13'),
              null,
              'Daily Era done record must lock when entering finish card rather than before Q5 reveal closes'
            );
          }
          qCtrl.challenge.index++;
          if (r < 4) qCtrl.presentEraRound();
        }
        qCtrl.stopChallenge();
        qCtrl.locale = 'en';
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('badge-quiz-era').textContent,
          'Result',
          `Expected EN Era Q5 pending-finish badge, got: ${getQuizEl('badge-quiz-era').textContent}`
        );
        assert.strictEqual(
          getQuizEl('sub-quiz-era').textContent,
          'All 5 done',
          `Expected EN Era Q5 pending-finish subtitle, got: ${getQuizEl('sub-quiz-era').textContent}`
        );
        qCtrl.locale = 'zh';
        qCtrl.startChallenge({ variant: 'era' });
        assert.strictEqual(qCtrl.challenge.isDaily, true, 'Re-entering Era Q5 pending-finish must land on Daily finish card');
        assert.strictEqual(qCtrl.challenge.finished, true, 'Re-entering Era Q5 pending-finish must open finished state directly');
        assert.strictEqual(qCtrl.challenge.score, 95, 'Re-entering Era Q5 pending-finish must preserve score 95');
        assert.strictEqual(
          getQuizEl('challenge-result').classList.contains('is-hidden'),
          false,
          'Direct re-entry onto Era finish card must unhide #challenge-result'
        );
        assert.strictEqual(
          qCtrl._readDailyRecord('era', '2026-12-13') && qCtrl._readDailyRecord('era', '2026-12-13').score,
          95,
          'Landing on Era finish card must lock Daily done record'
        );
        assert.strictEqual(
          qCtrl._readDailyProgress('era', '2026-12-13'),
          null,
          'Locking Daily Era done record must clear progress'
        );
        const eraShareEn = (() => {
          qCtrl.locale = 'en';
          return qCtrl._formatQuizShareText();
        })();
        assert(
          eraShareEn.includes('Daily (2026.12.13)') &&
            eraShareEn.includes('Era Guess 95 / 100') &&
            (eraShareEn.includes('All 5 exact') || eraShareEn.includes('Best: Q')) &&
            eraShareEn.includes('Same 5 maps today — beat my score:') &&
            eraShareEn.includes('?quiz=era'),
          `Unexpected EN Daily Era share text: ${eraShareEn}`
        );
        qCtrl.locale = 'zh';
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('txt-quiz-daily-head').classList.contains('is-all-done'),
          true,
          'Completing both Daily quizzes must set is-all-done on popover header'
        );
        assert.strictEqual(
          getQuizEl('txt-quiz-daily-meta').textContent,
          '全网同 5 题',
          `Expected clean daily meta text even after both done, got: ${getQuizEl('txt-quiz-daily-meta').textContent}`
        );
        qCtrl.locale = 'en';
        qCtrl._syncQuizPopoverDailySubtitles();
        assert.strictEqual(
          getQuizEl('txt-quiz-daily-meta').textContent,
          'Same 5 Qs',
          `Expected clean EN daily meta text, got: ${getQuizEl('txt-quiz-daily-meta').textContent}`
        );
        // Re-rendering finished Daily Era card on locale toggle (en / zh-tw) must NOT self-demote to Free Play
        assert.strictEqual(
          qCtrl.challenge._dailyRecorded,
          true,
          'Finished Daily Era session must mark _dailyRecorded'
        );
        for (const locCheck of ['en', 'zh-tw']) {
          qCtrl.locale = locCheck;
          qCtrl._finishEraChallenge();
          assert.strictEqual(
            qCtrl.challenge.isDaily,
            true,
            `Re-rendering finished Daily Era under locale=${locCheck} must preserve isDaily=true`
          );
          assert.strictEqual(
            qCtrl.challenge.dailyDate,
            '2026-12-13',
            `Re-rendering finished Daily Era under locale=${locCheck} must preserve dailyDate`
          );
          assert.strictEqual(
            sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl).isDaily,
            true,
            `Poster built after locale=${locCheck} switch on finished Daily Era must stay Daily`
          );
        }
        qCtrl.locale = 'zh';
        qCtrl._finishEraChallenge();
        const eraPoster = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
        assert.strictEqual(
          eraPoster.best && eraPoster.best.idx,
          2,
          `Era best must prefer full-point Q2 (+20) over hint-penalized Q1 (+15), got idx=${eraPoster.best && eraPoster.best.idx}`
        );
        assert.strictEqual(
          eraPoster.best && eraPoster.best.pts,
          20,
          `Era best must have pts=20, got ${eraPoster.best && eraPoster.best.pts}`
        );

        // Dual-tab anti-cheat for Era: an unrecorded stale second tab must demote to Free Play on finish
        delete qCtrl.challenge._dailyRecorded;
        qCtrl.challenge.isDaily = true;
        qCtrl.challenge.dailyDate = '2026-12-13';
        qCtrl._finishEraChallenge();
        assert.strictEqual(
          qCtrl.challenge.isDaily,
          false,
          'Dual-tab Era finish after done record exists must demote to Free Play'
        );
        qCtrl.locale = 'en';
        qCtrl.startChallenge({ variant: 'era' });
        assert.strictEqual(qCtrl.challenge.isDaily, false, 'Second Era round on same day must launch Free Play directly');
        assert.strictEqual(getQuizEl('challenge-mode-tag').textContent, 'Free Play');

        // Two tabs share storage, but each retains the Beijing date of its own deck.
        for (const variant of ['locate', 'era']) {
          const yesterday = '2026-12-31';
          const today = '2027-01-01';
          const openRound = (date) => {
            qCtrl.stopChallenge();
            qCtrl._dailyDateOverride = date;
            qCtrl.startChallenge({ variant });
            assert.strictEqual(qCtrl.challenge.dailyDate, date);
            return qCtrl.challenge;
          };
          const answer = (round) => {
            qCtrl.challenge = round;
            if (variant === 'era') {
              round.guessYear = round.deck[round.index].focusYear;
              qCtrl._evaluateEraGuess();
            } else {
              const [x, y] = qCtrl.projector.toScreen(...round.deck[round.index].settlement.coord);
              qCtrl._evaluateLocateClick(x, y);
            }
          };
          const finish = (round) => {
            qCtrl.challenge = round;
            if (variant === 'era') qCtrl._finishEraChallenge();
            else qCtrl._finishChallenge();
          };
          const oldRound = openRound(yesterday);
          const currentRound = openRound(today);
          answer(currentRound);
          const todayProgress = qCtrl._readDailyProgress(variant, today);
          assert(todayProgress, `${variant}: today's first answer persists`);

          answer(oldRound);
          assert.deepStrictEqual(qCtrl._readDailyProgress(variant, today), todayProgress,
            `${variant}: a late answer must not overwrite today's progress`);
          finish(oldRound);
          assert.deepStrictEqual(qCtrl._readDailyProgress(variant, today), todayProgress,
            `${variant}: an older finish must not clear today's progress`);
          assert.strictEqual(oldRound.isDaily, true);
          assert.strictEqual(oldRound.dailyDate, yesterday);

          finish(currentRound);
          const todayDone = qCtrl._readDailyRecord(variant, today);
          assert(todayDone, `${variant}: today's finish persists`);
          const lockedStore = qCtrl._readDailyStore();
          assert.strictEqual(lockedStore[variant].streak.count, 2);
          const lateTab = {
            ...oldRound,
            history: [],
            index: 0,
            answered: false,
            finished: false,
            score: 0,
            _dailyRecorded: false,
          };
          answer(lateTab);
          assert.deepStrictEqual(qCtrl._readDailyStore(), lockedStore,
            `${variant}: a late answer cannot repopulate progress after today's finish`);
          finish(lateTab);
          assert.deepStrictEqual(qCtrl._readDailyStore(), lockedStore,
            `${variant}: a late finish must not replace today's score or streak`);
          assert.strictEqual(lateTab.isDaily, true);
          assert.strictEqual(lateTab.dailyDate, yesterday);
        }
      } finally {
        qCtrl._dailyDateOverride = null;
        sandbox.localStorage = savedLs;
      }
    }

    qCtrl.stopChallenge();
  }
  } finally {
    ctrl.locale = origLocale;
  }
}

module.exports = { runQuizSuite };
