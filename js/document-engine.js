/* ==========================================================================
   EASY WORD EDITOR - Structured DOM Document Engine & Undo/Redo History
   Shared Namespace: window.EWE.doc
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var PAPER_SIZES = {
    a4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
    legal: { label: 'Legal (215.9 × 355.6 mm)', widthMm: 215.9, heightMm: 355.6 },
    letter: { label: 'Letter (215.9 × 279.4 mm)', widthMm: 215.9, heightMm: 279.4 },
    foolscap: { label: 'Foolscap (215.9 × 330.2 mm)', widthMm: 215.9, heightMm: 330.2 },
    stamp: { label: 'Stamp Paper (215.9 × 355.6 mm)', widthMm: 215.9, heightMm: 355.6 },
    custom: { label: 'Custom (mm)', widthMm: 210, heightMm: 297 }
  };

  var state = {
    current: null,
    history: [],
    historyIndex: -1,
    maxHistory: 40,
    savedRange: null,
    dirty: false
  };

  function uid() {
    return 'doc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultDocument(options) {
    var opts = options || {};
    var paperKey = opts.paper || 'a4';
    var isStamp = paperKey === 'stamp' || (Number(opts.stampGapMm) > 0);
    var actualPaper = paperKey === 'stamp' ? 'legal' : (PAPER_SIZES[paperKey] ? paperKey : 'a4');
    var dim = PAPER_SIZES[actualPaper] || PAPER_SIZES.a4;
    var stampGap = opts.stampGapMm !== undefined ? Number(opts.stampGapMm) : (isStamp ? 95 : 0);

    return {
      id: opts.id || uid(),
      title: opts.title || (isStamp ? 'Stamp Document' : 'Untitled Document'),
      folder: opts.folder || 'Drafts',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      locked: false,
      passwordHash: '',
      lockedPages: [],
      pageSetup: {
        paper: actualPaper,
        widthMm: dim.widthMm,
        heightMm: dim.heightMm,
        orientation: 'portrait',
        margins: {
          top: isStamp ? 12 : 25.4,
          bottom: 25.4,
          left: 25.4,
          right: 25.4,
          gutter: 0,
          unit: 'mm'
        },
        stampGapMm: stampGap,
        leftMarginEnabled: false,
        leftMarginText: '',
        rightMarginEnabled: false,
        rightMarginText: '',
        headerEnabled: false,
        headerText: '',
        headerLeft: '',
        headerCenter: '',
        headerRight: '',
        footerEnabled: false,
        footerText: '',
        footerLeft: '',
        footerCenter: '',
        footerRight: '',
        pageNumber: {
          enabled: false,
          position: 'bottom-right',
          format: 'page-x-of-n',
          startFrom: 1,
          diffFirstPage: false
        },
        pageBorder: {
          enabled: false,
          style: 'solid',
          widthPx: 1,
          color: '#111827'
        },
        pageColor: '#ffffff',
        pageBgCss: '',
        lineHeight: '1.15',
        paraBeforePt: 0,
        paraAfterPt: 0,
        watermark: {
          type: 'none',
          text: 'CONFIDENTIAL',
          imageData: '',
          opacity: 0.12
        },
        columns: {
          count: 1,
          gapMm: 8,
          divider: false
        }
      },
      defaultFont: opts.defaultFont || "'Kalpurush', 'Noto Sans Bengali', sans-serif",
      defaultFontSizePt: opts.defaultFontSizePt || 14,
      contentHtml: opts.contentHtml || '<p><br></p>'
    };
  }

  function loadDocument(doc) {
    var base = createDefaultDocument();
    var merged = Object.assign({}, base, doc || {});
    var srcPs = (doc && doc.pageSetup) || {};
    merged.pageSetup = Object.assign({}, base.pageSetup, srcPs);
    merged.pageSetup.margins = Object.assign({}, base.pageSetup.margins, srcPs.margins || {});
    merged.pageSetup.pageBorder = Object.assign({}, base.pageSetup.pageBorder, srcPs.pageBorder || {});
    merged.pageSetup.watermark = Object.assign({}, base.pageSetup.watermark, srcPs.watermark || {});
    merged.pageSetup.columns = Object.assign({}, base.pageSetup.columns, srcPs.columns || {});
    merged.pageSetup.pageNumber = Object.assign({}, base.pageSetup.pageNumber, srcPs.pageNumber || {});

    if (merged.pageSetup.headerText && !merged.pageSetup.headerLeft && !merged.pageSetup.headerCenter && !merged.pageSetup.headerRight) {
      merged.pageSetup.headerLeft = merged.pageSetup.headerText;
    }
    if (merged.pageSetup.footerText && !merged.pageSetup.footerLeft && !merged.pageSetup.footerCenter && !merged.pageSetup.footerRight) {
      merged.pageSetup.footerLeft = merged.pageSetup.footerText;
    }

    if (srcPs.court) {
      if (srcPs.court.stampGapMm && !merged.pageSetup.stampGapMm) {
        merged.pageSetup.stampGapMm = srcPs.court.stampGapMm;
      }
      if (srcPs.court.leftNoteText && !merged.pageSetup.leftMarginText) {
        merged.pageSetup.leftMarginText = srcPs.court.leftNoteText;
        merged.pageSetup.leftMarginEnabled = true;
      }
    }
    if (srcPs.pageNumberFormat && !srcPs.pageNumber) {
      merged.pageSetup.pageNumber.enabled = srcPs.pageNumberFormat !== 'none';
      merged.pageSetup.pageNumber.format = srcPs.pageNumberFormat === 'none' ? 'page-x-of-n' : srcPs.pageNumberFormat;
    }
    if (!Array.isArray(merged.lockedPages)) merged.lockedPages = [];

    state.current = merged;
    state.history = [];
    state.historyIndex = -1;
    state.savedRange = null;
    state.dirty = false;
    pushHistory('Initial State');
    return state.current;
  }

  function getCurrent() {
    if (!state.current) {
      loadDocument(createDefaultDocument());
    }
    return state.current;
  }

  function pushHistory(label) {
    if (!state.current) return;
    var snap = {
      label: label || 'Edit',
      timestamp: Date.now(),
      title: state.current.title,
      contentHtml: state.current.contentHtml,
      pageSetup: clone(state.current.pageSetup)
    };
    var cur = state.history[state.historyIndex];
    if (cur && cur.contentHtml === snap.contentHtml && JSON.stringify(cur.pageSetup) === JSON.stringify(snap.pageSetup) && cur.title === snap.title) {
      return;
    }
    if (state.historyIndex < state.history.length - 1) {
      state.history = state.history.slice(0, state.historyIndex + 1);
    }
    state.history.push(snap);
    if (state.history.length > state.maxHistory) {
      state.history.shift();
    }
    state.historyIndex = state.history.length - 1;
  }

  function canUndo() { return state.historyIndex > 0; }
  function canRedo() { return state.historyIndex >= 0 && state.historyIndex < state.history.length - 1; }

  function applyHistoryEntry(idx) {
    if (idx < 0 || idx >= state.history.length || !state.current) return false;
    var entry = state.history[idx];
    state.historyIndex = idx;
    state.current.title = entry.title;
    state.current.contentHtml = entry.contentHtml;
    state.current.pageSetup = clone(entry.pageSetup);
    state.dirty = true;
    return true;
  }

  function undo() {
    if (!canUndo()) return false;
    return applyHistoryEntry(state.historyIndex - 1);
  }

  function redo() {
    if (!canRedo()) return false;
    return applyHistoryEntry(state.historyIndex + 1);
  }

  function getHistoryList() {
    return state.history.map(function (h, i) {
      return { index: i, label: h.label, timestamp: h.timestamp, active: i === state.historyIndex };
    });
  }

  function syncFromDom() {
    if (!state.current) return '';
    if (EWE.pagination && typeof EWE.pagination.collectContentHtml === 'function') {
      state.current.contentHtml = EWE.pagination.collectContentHtml();
    }
    return state.current.contentHtml;
  }

  function markDirty(label) {
    state.dirty = true;
    syncFromDom();
    if (label) pushHistory(label);
    if (EWE.app && typeof EWE.app.onDocumentChanged === 'function') {
      EWE.app.onDocumentChanged();
    }
  }

  function isEditableEl(node) {
    if (!node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.closest) return null;
    return el.closest('.doc-page-body, .doc-hf-slot, .doc-header-text, .doc-footer-text, .doc-left-margin-note, .doc-right-margin-note');
  }

  function saveSelection() {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    var range = sel.getRangeAt(0);
    if (isEditableEl(range.commonAncestorContainer)) {
      state.savedRange = range.cloneRange();
    }
  }

  function restoreSelection() {
    if (!state.savedRange) return false;
    try {
      var sc = state.savedRange.startContainer;
      if (!sc || !global.document.contains(sc)) return false;
      var sel = global.getSelection && global.getSelection();
      if (!sel) return false;
      sel.removeAllRanges();
      sel.addRange(state.savedRange);
      return true;
    } catch (e) {
      return false;
    }
  }

  function getActivePageBody() {
    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount > 0) {
      var active = isEditableEl(sel.anchorNode);
      if (active) return active;
    }
    if (state.savedRange && global.document.contains(state.savedRange.startContainer)) {
      var savedEl = isEditableEl(state.savedRange.startContainer);
      if (savedEl) return savedEl;
    }
    return global.document.querySelector('.doc-page-body');
  }

  function insertHtmlAtCaret(html) {
    var doc = getCurrent();
    if (doc.locked) return false;
    restoreSelection();
    var body = getActivePageBody();
    if (!body || body.contentEditable === 'false') return false;
    body.focus();

    var sel = global.getSelection();
    if (sel && sel.rangeCount > 0) {
      var range = sel.getRangeAt(0);
      if (!body.contains(range.commonAncestorContainer)) {
        range = global.document.createRange();
        range.selectNodeContents(body);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      range.deleteContents();
      var temp = global.document.createElement('div');
      temp.innerHTML = html;
      var frag = global.document.createDocumentFragment();
      var lastNode = null;
      while (temp.firstChild) {
        lastNode = frag.appendChild(temp.firstChild);
      }
      range.insertNode(frag);
      if (lastNode) {
        range.setStartAfter(lastNode);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      saveSelection();
      markDirty('Insert Element');
      if (EWE.pagination) EWE.pagination.scheduleReflow();
      return true;
    }
    return false;
  }

  function getStats() {
    var doc = getCurrent();
    var temp = global.document.createElement('div');
    temp.innerHTML = doc.contentHtml || '';
    var text = (temp.innerText || temp.textContent || '').replace(/\u00a0/g, ' ');
    var trimmed = text.trim();
    var words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    var chars = text.length;
    var charsNoSpace = text.replace(/\s+/g, '').length;
    var paragraphs = temp.querySelectorAll('p, h1, h2, h3, li, blockquote').length || (trimmed ? 1 : 0);
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page').length || 1;

    return {
      words: words,
      chars: chars,
      charsNoSpace: charsNoSpace,
      paragraphs: paragraphs,
      pages: pages
    };
  }

  function simpleHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return (h >>> 0).toString(16);
  }

  EWE.doc = {
    PAPER_SIZES: PAPER_SIZES,
    createDefaultDocument: createDefaultDocument,
    loadDocument: loadDocument,
    getCurrent: getCurrent,
    pushHistory: pushHistory,
    undo: undo,
    redo: redo,
    canUndo: canUndo,
    canRedo: canRedo,
    applyHistoryEntry: applyHistoryEntry,
    getHistoryList: getHistoryList,
    syncFromDom: syncFromDom,
    markDirty: markDirty,
    saveSelection: saveSelection,
    restoreSelection: restoreSelection,
    getSavedRange: function () { return state.savedRange; },
    getActivePageBody: getActivePageBody,
    insertHtmlAtCaret: insertHtmlAtCaret,
    getStats: getStats,
    simpleHash: simpleHash,
    isDirty: function () { return state.dirty; },
    clearDirty: function () { state.dirty = false; }
  };
})(window);
