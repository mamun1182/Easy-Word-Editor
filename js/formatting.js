/* ==========================================================================
   EASY WORD EDITOR - Formatting, 1-72 Font Size, S/L Steppers,
   40+ MS-Word Colors, 16-Color Live Multi-Color, WordArt, Tab, Select All
   Shared Namespace: window.EWE.formatting
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var RAINBOW_16 = [
    '#dc2626', '#ea580c', '#d97706', '#ca8a04',
    '#65a30d', '#16a34a', '#059669', '#0d9488',
    '#0284c7', '#2563eb', '#4f46e5', '#7c3aed',
    '#9333ea', '#c026d3', '#db2777', '#e11d48'
  ];

  var MS_WORD_COLORS = [
    '#000000', '#1f2937', '#4b5563', '#6b7280', '#9ca3af', '#d1d5db', '#e5e7eb', '#ffffff',
    '#7f1d1d', '#991b1b', '#dc2626', '#ef4444', '#f87171', '#ea580c', '#f97316', '#fb923c',
    '#78350f', '#b45309', '#d97706', '#f59e0b', '#eab308', '#ca8a04', '#65a30d', '#84cc16',
    '#14532d', '#166534', '#16a34a', '#22c55e', '#059669', '#0d9488', '#0891b2', '#06b6d4',
    '#1e3a8a', '#1d4ed8', '#2563eb', '#3b82f6', '#0284c7', '#4f46e5', '#6366f1', '#7c3aed',
    '#581c87', '#7e22ce', '#9333ea', '#a855f7', '#c026d3', '#db2777', '#e11d48', '#be123c'
  ];

  var state = {
    currentSizePt: 14,
    activeFontSizePt: null,
    activeFontFamily: '',
    activeTextColor: '',
    multiColorMode: 'off', // 'off' | 'letter' | 'word'
    rainbowIdx: 0,
    activeWordArtClass: '',
    activeWordArtFont: "'Kalpurush', sans-serif",
    activeWordArtSize: 24,
    isApplyingLiveStyle: false,
    skipSizeRefreshUntil: 0,
    holdTimer: null,
    holdInterval: null
  };

  function populateFontSizeSelect() {
    var selEl = global.document.getElementById('selFontSize');
    if (!selEl) return;
    selEl.innerHTML = '';
    for (var s = 1; s <= 72; s++) {
      var opt = global.document.createElement('option');
      opt.value = String(s);
      opt.textContent = String(s);
      selEl.appendChild(opt);
    }
    selEl.value = String(state.currentSizePt || 14);
  }

  function updateSizeSelectReadout(pt) {
    var selEl = global.document.getElementById('selFontSize');
    if (selEl) selEl.value = String(pt);
  }

  function nextRainbowColor() {
    var c = RAINBOW_16[state.rainbowIdx % RAINBOW_16.length];
    state.rainbowIdx = (state.rainbowIdx + 1) % RAINBOW_16.length;
    return c;
  }

  function splitGraphemes(str) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(str), function (x) {
        return x.segment;
      });
    }
    return Array.from(str);
  }

  function buildMultiColorHtml(str, perLetter) {
    if (!perLetter) {
      return '<span style="color:' + nextRainbowColor() + ';">' + str.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>';
    }
    return splitGraphemes(str).map(function (ch) {
      if (/^\s+$/.test(ch)) return ch;
      return '<span style="color:' + nextRainbowColor() + ';">' + ch.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>';
    }).join('');
  }

  function isNodeInEditor(node) {
    if (!node) return false;
    var el = node.nodeType === 1 ? node : node.parentElement;
    return !!(el && el.closest && el.closest('.doc-page-body, .doc-hf-slot, .doc-left-margin-note, .doc-right-margin-note'));
  }

  function ensureActiveSelection() {
    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount > 0 && isNodeInEditor(sel.anchorNode)) {
      return sel;
    }

    var saved = EWE.doc.getSavedRange ? EWE.doc.getSavedRange() : null;
    var backupRange = null;
    if (saved && saved.startContainer && global.document.contains(saved.startContainer)) {
      backupRange = saved.cloneRange();
    }

    var body = EWE.doc.getActivePageBody();
    if (body) {
      if (global.document.activeElement !== body) {
        body.focus();
      }
      if (backupRange) {
        sel = global.getSelection && global.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(backupRange);
          EWE.doc.saveSelection();
          return sel;
        }
      }
    }
    return global.getSelection && global.getSelection();
  }

  function moveCaretOutsideInlineTags(tagList) {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    var range = sel.getRangeAt(0);
    if (!range.collapsed) return;

    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    var body = el && el.closest && el.closest('.doc-page-body, .doc-hf-slot, .doc-left-margin-note, .doc-right-margin-note');
    if (!body) return;

    var topTag = null;
    var cur = el;
    while (cur && cur !== body) {
      if (cur.nodeType === 1 && tagList.indexOf(cur.tagName.toUpperCase()) !== -1) {
        topTag = cur;
      }
      cur = cur.parentElement;
    }
    if (!topTag || !topTag.parentNode) return;

    var afterRange = global.document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEndAfter(topTag);
    var tailFrag = afterRange.extractContents();

    var zwsp = global.document.createTextNode('\u200B');
    if (topTag.nextSibling) {
      topTag.parentNode.insertBefore(zwsp, topTag.nextSibling);
    } else {
      topTag.parentNode.appendChild(zwsp);
    }

    var tailText = (tailFrag.textContent || '').replace(/\u200B/g, '');
    if (tailText.length > 0 && zwsp.parentNode) {
      if (zwsp.nextSibling) zwsp.parentNode.insertBefore(tailFrag, zwsp.nextSibling);
      else zwsp.parentNode.appendChild(tailFrag);
    }
    if (!(topTag.textContent || '').replace(/\u200B/g, '').trim() && !topTag.querySelector('img,br')) {
      topTag.remove();
    }

    var nr = global.document.createRange();
    nr.setStart(zwsp, 1);
    nr.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nr);
  }

  function execFormat(cmd, value) {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) {
      EWE.ui.showToast('ডকুমেন্টটি Read-Only লক করা আছে');
      return;
    }

    var sel = ensureActiveSelection();
    var wasCollapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
    var prevState = false;
    try { prevState = global.document.queryCommandState(cmd); } catch (e) {}

    try {
      global.document.execCommand(cmd, false, value !== undefined ? value : null);
    } catch (e) {}

    if (wasCollapsed && (cmd === 'bold' || cmd === 'italic' || cmd === 'underline')) {
      var nowState = false;
      try { nowState = global.document.queryCommandState(cmd); } catch (e) {}
      if (prevState && nowState) {
        if (cmd === 'bold') moveCaretOutsideInlineTags(['B', 'STRONG']);
        if (cmd === 'italic') moveCaretOutsideInlineTags(['I', 'EM']);
        if (cmd === 'underline') moveCaretOutsideInlineTags(['U']);
      }
    }

    EWE.doc.saveSelection();
    EWE.doc.markDirty('Format: ' + cmd);
    refreshToolbarState();
    EWE.pagination.scheduleReflow();
  }

  function applyBlockAlignment(alignCmd, cssAlign) {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) {
      EWE.ui.showToast('ডকুমেন্টটি Read-Only লক করা আছে');
      return;
    }
    var sel = ensureActiveSelection();
    if (sel && sel.rangeCount > 0) {
      var node = sel.anchorNode;
      var el = node && (node.nodeType === 1 ? node : node.parentElement);
      if (el && el.classList && el.classList.contains('doc-page-body')) {
        try { global.document.execCommand('formatBlock', false, 'P'); } catch (e) {}
      }
    }
    try {
      global.document.execCommand(alignCmd, false, null);
    } catch (e) {}

    var blk = getClosestBlock();
    if (blk) {
      blk.style.textAlign = cssAlign;
    }
    EWE.doc.saveSelection();
    EWE.doc.markDirty('Align: ' + cssAlign);
    refreshToolbarState();
  }

  function clearAllFormatting() {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) return;
    state.multiColorMode = 'off';
    state.activeWordArtClass = '';
    state.activeTextColor = '';
    state.activeFontSizePt = null;
    state.activeFontFamily = '';
    syncModeButtons();

    var sel = ensureActiveSelection();
    try {
      global.document.execCommand('removeFormat', false, null);
    } catch (e) {}

    if (sel && sel.rangeCount > 0) {
      var range = sel.getRangeAt(0);
      if (!range.collapsed) {
        var frag = range.extractContents();
        var clean = global.document.createElement('div');
        clean.appendChild(frag);
        clean.querySelectorAll('b,strong,i,em,u,s,strike,del,font').forEach(function (tag) {
          var span = global.document.createElement('span');
          while (tag.firstChild) span.appendChild(tag.firstChild);
          tag.parentNode.replaceChild(span, tag);
        });
        clean.querySelectorAll('*').forEach(function (el) {
          el.className = '';
          el.style.fontWeight = '';
          el.style.fontStyle = '';
          el.style.textDecoration = '';
          el.style.backgroundColor = '';
          el.style.color = '';
          el.style.fontSize = '';
          el.style.fontFamily = '';
        });
        var outFrag = global.document.createDocumentFragment();
        var firstNode = null, lastNode = null;
        while (clean.firstChild) {
          lastNode = clean.firstChild;
          if (!firstNode) firstNode = lastNode;
          outFrag.appendChild(lastNode);
        }
        range.insertNode(outFrag);
        if (firstNode && lastNode) {
          var nr = global.document.createRange();
          nr.setStartBefore(firstNode);
          nr.setEndAfter(lastNode);
          sel.removeAllRanges();
          sel.addRange(nr);
        }
      } else {
        moveCaretOutsideInlineTags(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'FONT']);
      }
    }
    EWE.doc.saveSelection();
    EWE.doc.markDirty('Clear Formatting');
    refreshToolbarState();
    EWE.pagination.scheduleReflow();
  }

  function selectTextInsideContainer(sel, container) {
    if (!sel || !container) return;
    var walker = global.document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null, false);
    var firstT = null, lastT = null, cur;
    while ((cur = walker.nextNode())) {
      if ((cur.textContent || '').replace(/\u200B/g, '').length > 0) {
        if (!firstT) firstT = cur;
        lastT = cur;
      }
    }
    var nr = global.document.createRange();
    if (firstT && lastT) {
      nr.setStart(firstT, 0);
      nr.setEnd(lastT, lastT.textContent.length);
    } else {
      nr.selectNodeContents(container);
    }
    sel.removeAllRanges();
    sel.addRange(nr);
  }

  function stripConflictingInlineStyles(root, styleObj) {
    if (!styleObj || !root.querySelectorAll) return;
    root.querySelectorAll('*').forEach(function (ch) {
      if (ch.classList && ch.classList.contains('ewe-insert-obj')) return;
      if (styleObj.color) ch.style.color = '';
      if (styleObj.fontSize) ch.style.fontSize = '';
      if (styleObj.fontFamily) ch.style.fontFamily = '';
      if (styleObj.textDecoration) ch.style.textDecoration = '';
    });
    root.querySelectorAll('font').forEach(function (f) {
      if (styleObj.color) f.removeAttribute('color');
      if (styleObj.fontSize) f.removeAttribute('size');
      if (styleObj.fontFamily) f.removeAttribute('face');
    });
  }

  function wrapSelectionWithSpanStyle(styleObj, className) {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) return;
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0) return;

    var range = sel.getRangeAt(0);
    if (range.collapsed) {
      var spanEmpty = global.document.createElement('span');
      Object.keys(styleObj || {}).forEach(function (k) { spanEmpty.style[k] = styleObj[k]; });
      if (className) spanEmpty.className = className;
      spanEmpty.innerHTML = '&#8203;';
      range.insertNode(spanEmpty);
      range.selectNodeContents(spanEmpty);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      var extracted = range.extractContents();
      var hasBlocks = extracted.querySelector && extracted.querySelector('p, div, h1, h2, h3, li, blockquote');

      if (hasBlocks) {
        stripConflictingInlineStyles(extracted, styleObj);
        var blocks = extracted.querySelectorAll('p, div, h1, h2, h3, li, blockquote');
        blocks.forEach(function (blk) {
          if (blk.classList && (blk.classList.contains('ewe-insert-obj') || blk.classList.contains('ewe-obj-handle'))) return;
          Object.keys(styleObj || {}).forEach(function (k) { blk.style[k] = styleObj[k]; });
          if (className) blk.classList.add(className);
        });
        var firstB = extracted.firstChild;
        var lastB = extracted.lastChild;
        range.insertNode(extracted);
        if (firstB && lastB) {
          var br = global.document.createRange();
          br.setStartBefore(firstB);
          br.setEndAfter(lastB);
          sel.removeAllRanges();
          sel.addRange(br);
        }
      } else {
        var span = global.document.createElement('span');
        Object.keys(styleObj || {}).forEach(function (k) {
          span.style[k] = styleObj[k];
        });
        if (className) span.className = className;
        stripConflictingInlineStyles(extracted, styleObj);
        span.appendChild(extracted);
        range.insertNode(span);
        selectTextInsideContainer(sel, span);
      }
    }
    EWE.doc.saveSelection();
    EWE.doc.markDirty('Style');
    refreshToolbarState();
    EWE.pagination.scheduleReflow();
  }

  function getClosestBlock() {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    var node = sel.anchorNode;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return null;
    var blk = el.closest('p, h1, h2, h3, li, blockquote, div.ewe-notice-box, div.ewe-text-box, td, th');
    if (blk && !blk.classList.contains('doc-page-body')) return blk;
    return null;
  }

  function setFontSizePt(pt) {
    var clamped = Math.max(1, Math.min(72, Math.round(Number(pt) || 14)));
    state.currentSizePt = clamped;
    state.activeFontSizePt = clamped;
    state.skipSizeRefreshUntil = Date.now() + 300;
    updateSizeSelectReadout(clamped);

    var sel = ensureActiveSelection();
    if (sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed) {
      wrapSelectionWithSpanStyle({ fontSize: clamped + 'pt' });
    } else {
      var blk = getClosestBlock();
      var blkEmpty = blk && !(blk.innerText || '').replace(/[\u200B\s]/g, '');
      if (blkEmpty) {
        blk.style.fontSize = clamped + 'pt';
      }
      var body = EWE.doc.getActivePageBody();
      var bodyEmpty = body && !(body.innerText || '').replace(/[\u200B\s]/g, '');
      if (bodyEmpty && body.classList.contains('doc-page-body')) {
        EWE.doc.getCurrent().defaultFontSizePt = clamped;
        body.style.fontSize = clamped + 'pt';
      }
      wrapSelectionWithSpanStyle({ fontSize: clamped + 'pt' });
    }
  }

  function setFontFamily(fontVal) {
    if (!fontVal) return;
    state.activeFontFamily = fontVal;
    state.skipSizeRefreshUntil = Date.now() + 300;
    var selEl = global.document.getElementById('selFontFamily');
    if (selEl) selEl.value = fontVal;

    var sel = ensureActiveSelection();
    if (sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed) {
      wrapSelectionWithSpanStyle({ fontFamily: fontVal });
    } else {
      var body = EWE.doc.getActivePageBody();
      var bodyEmpty = body && !(body.innerText || '').replace(/[\u200B\s]/g, '');
      if (bodyEmpty && body.classList.contains('doc-page-body')) {
        EWE.doc.getCurrent().defaultFont = fontVal;
        body.style.fontFamily = fontVal;
      }
      wrapSelectionWithSpanStyle({ fontFamily: fontVal });
    }
  }

  function stepFontSize(delta) {
    var selEl = global.document.getElementById('selFontSize');
    var base = Number(state.currentSizePt) || (selEl ? Number(selEl.value) : 14) || 14;
    setFontSizePt(base + delta);
  }

  function bindHoldStepper(btn, delta) {
    if (!btn) return;
    var lastPointerTs = 0;
    var stopHold = function () {
      clearTimeout(state.holdTimer);
      clearInterval(state.holdInterval);
    };
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      lastPointerTs = Date.now();
      stepFontSize(delta);
      stopHold();
      state.holdTimer = setTimeout(function () {
        state.holdInterval = setInterval(function () {
          stepFontSize(delta);
        }, 85);
      }, 340);
    });
    btn.addEventListener('click', function (e) {
      if (Date.now() - lastPointerTs < 400) return;
      e.preventDefault();
      stepFontSize(delta);
    });
    btn.addEventListener('pointerup', stopHold);
    btn.addEventListener('pointercancel', stopHold);
    btn.addEventListener('pointerleave', stopHold);
  }

  function syncModeButtons() {
    var mc1 = global.document.getElementById('btnMultiColor');
    var mc2 = global.document.getElementById('sqMultiColor');
    var wa1 = global.document.getElementById('btnOpenWordArt');
    var wa2 = global.document.getElementById('btnInsertWordArt');
    var bar1 = global.document.getElementById('textColorBar');
    var bar2 = global.document.getElementById('sqColorBar');

    if (mc1) mc1.classList.toggle('active', state.multiColorMode !== 'off');
    if (mc2) mc2.classList.toggle('active', state.multiColorMode !== 'off');
    if (wa1) {
      wa1.classList.toggle('active', !!state.activeWordArtClass);
      wa1.textContent = state.activeWordArtClass ? '✨ ON' : '✨ WordArt';
    }
    if (wa2) {
      wa2.classList.toggle('active', !!state.activeWordArtClass);
      wa2.textContent = state.activeWordArtClass ? '✨ ON' : '✨ WordArt';
    }
    if (bar1 && state.activeTextColor) bar1.style.background = state.activeTextColor;
    if (bar2 && state.activeTextColor) bar2.style.background = state.activeTextColor;
  }

  function applyTextColorHex(hex) {
    state.multiColorMode = 'off';
    state.activeWordArtClass = '';
    state.activeTextColor = hex;
    syncModeButtons();

    var sel = ensureActiveSelection();
    if (sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed) {
      wrapSelectionWithSpanStyle({ color: hex });
    } else {
      wrapSelectionWithSpanStyle({ color: hex });
      EWE.ui.showToast('এখন এই রঙে টাইপ হবে');
    }
  }

  function openTextColorModal() {
    EWE.doc.saveSelection();
    var cells = MS_WORD_COLORS.map(function (hex) {
      var selCls = (state.activeTextColor === hex) ? ' selected' : '';
      return '<button type="button" class="ms-color-cell' + selCls + '" data-col="' + hex + '" style="background:' + hex + ';"></button>';
    }).join('');

    EWE.ui.openModal({
      title: '🎨 ফন্ট কালার (MS Word প্যালেট)',
      html:
        '<p class="muted-note">যেকোনো রঙ বাছাই করলে সিলেক্ট করা লেখার রঙ বদলাবে অথবা সেই রঙে সরাসরি টাইপ হতে থাকবে:</p>' +
        '<div class="ms-color-grid">' + cells + '</div>' +
        '<div class="field-group" style="margin-top:6px;">' +
          '<label class="field-label">কাস্টম রঙ বেছে নিন (যেকোনো শেড):</label>' +
          '<input id="msCustomColPick" type="color" value="' + (state.activeTextColor || '#dc2626') + '" style="width:100%;height:42px;border:none;background:transparent;" />' +
        '</div>',
      buttons: [
        {
          label: 'কাস্টম রঙ ব্যবহার করুন',
          className: 'btn btn-primary',
          onClick: function () {
            var val = global.document.getElementById('msCustomColPick').value;
            EWE.ui.closeModal();
            applyTextColorHex(val);
          }
        },
        {
          label: 'ডিফল্ট কালো (#111827)',
          className: 'btn',
          onClick: function () {
            EWE.ui.closeModal();
            applyTextColorHex('#111827');
          }
        }
      ],
      onMount: function (body) {
        body.querySelectorAll('.ms-color-cell').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var hex = btn.dataset.col;
            EWE.ui.closeModal();
            applyTextColorHex(hex);
          });
        });
      }
    });
  }

  function openMultiColorModal() {
    EWE.doc.saveSelection();
    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && isNodeInEditor(sel.anchorNode)) {
      var html = buildMultiColorHtml(sel.toString(), true);
      execFormat('insertHTML', html);
      EWE.ui.showToast('১৬ রঙে লেখা রঙিন হয়েছে!');
      return;
    }

    EWE.ui.openModal({
      title: '🌈 ১৬-রঙের মাল্টিকালার টাইপিং',
      html:
        '<p class="muted-note">এখন থেকে আপনি যা টাইপ করবেন তা সরাসরি ১৬টি আলাদা রঙে লেখা হবে:</p>' +
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<button type="button" class="btn btn-primary mc-opt" data-mc="letter">🌈 প্রতি অক্ষরে ১৬ রঙ (অক্ষর মোড)</button>' +
          '<button type="button" class="btn mc-opt" data-mc="word">🎨 প্রতি শব্দে ১৬ রঙ (শব্দ মোড)</button>' +
          '<button type="button" class="btn btn-danger-soft mc-opt" data-mc="off">✕ মাল্টিকালার বন্ধ করুন (সাধারণ লেখা)</button>' +
        '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.mc-opt').forEach(function (b) {
          b.addEventListener('click', function () {
            state.multiColorMode = b.dataset.mc;
            if (state.multiColorMode !== 'off') {
              state.activeTextColor = '';
              state.activeWordArtClass = '';
            }
            EWE.ui.closeModal();
            syncModeButtons();
            ensureActiveSelection();
            EWE.ui.showToast(
              state.multiColorMode === 'letter' ? 'প্রতি অক্ষরে ১৬-রঙ চালু!' :
              (state.multiColorMode === 'word' ? 'প্রতি শব্দে ১৬-রঙ চালু!' : 'মাল্টিকালার বন্ধ হয়েছে')
            );
          });
        });
      }
    });
  }

  function applyWordArtDirect(cls, font, sizePt) {
    state.multiColorMode = 'off';
    state.activeTextColor = '';
    state.activeWordArtClass = cls;
    state.activeWordArtFont = font || "'Kalpurush', sans-serif";
    state.activeWordArtSize = Number(sizePt) || 24;
    syncModeButtons();

    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0) return;

    if (!cls) {
      moveCaretOutsideInlineTags(['SPAN', 'B', 'STRONG', 'I', 'EM', 'U']);
      EWE.ui.showToast('WordArt বন্ধ হয়েছে (সাধারণ লেখা)');
      return;
    }

    var styleObj = { fontSize: state.activeWordArtSize + 'pt', fontFamily: state.activeWordArtFont };
    if (!sel.getRangeAt(0).collapsed) {
      wrapSelectionWithSpanStyle(styleObj, cls);
      EWE.ui.showToast('WordArt স্টাইল যুক্ত হয়েছে!');
    } else {
      wrapSelectionWithSpanStyle(styleObj, cls);
      EWE.ui.showToast('এখন সরাসরি পেজে এই WordArt স্টাইলে টাইপ করুন!');
    }
  }

  function openWordArtModal() {
    EWE.doc.saveSelection();
    var presets = [
      ['wordart-gradient', 'Gradient'],
      ['wordart-gold', 'Gold 3D'],
      ['wordart-fire', 'Fire'],
      ['wordart-rainbow', 'Rainbow'],
      ['wordart-3d', 'Blue 3D'],
      ['wordart-neon', 'Neon Glow'],
      ['wordart-outline', 'Outline'],
      ['wordart-emboss', 'Emboss'],
      ['wordart-banner', 'Banner'],
      ['wordart-ribbon', 'Ribbon']
    ];
    var presetBtns = presets.map(function (p) {
      var act = state.activeWordArtClass === p[0] ? ' btn-primary' : '';
      return '<button type="button" class="btn btn-sm wa-direct' + act + '" data-cls="' + p[0] + '" style="justify-content:center;background:#ffffff;color:#111827;"><span class="' + p[0] + '" style="font-size:15px;">' + p[1] + '</span></button>';
    }).join('');

    EWE.ui.openModal({
      title: '✨ WordArt (সিলেক্ট করে সরাসরি পেজে টাইপ করুন)',
      html:
        '<p class="muted-note">যেকোনো স্টাইলে ট্যাপ করলেই সেই স্টাইলে সরাসরি পেজে টাইপ শুরু হবে (অথবা সিলেক্ট করা লেখায় বসবে):</p>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group">' +
            '<label class="field-label">স্টাইলিশ ফন্ট</label>' +
            '<select id="waFont" class="form-select">' +
              '<option value="\'Kalpurush\', sans-serif">Kalpurush</option>' +
              '<option value="\'Tiro Bangla\', serif">Tiro Bangla</option>' +
              '<option value="\'Hind Siliguri\', sans-serif">Hind Siliguri</option>' +
              '<option value="\'Nikosh\', serif">Nikosh</option>' +
              '<option value="\'Courgette\', cursive">Courgette (Cursive)</option>' +
              '<option value="\'Merriweather\', serif">Merriweather</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">সাইজ (pt)</label>' +
            '<input id="waSize" class="form-input" type="number" min="14" max="72" value="' + state.activeWordArtSize + '" />' +
          '</div>' +
        '</div>' +
        '<div class="modal-grid-2" style="margin-top:4px;">' + presetBtns + '</div>',
      buttons: [
        {
          label: '✕ Normal (স্টাইল বন্ধ)',
          className: 'btn btn-danger-soft',
          onClick: function () {
            EWE.ui.closeModal();
            applyWordArtDirect('', '', 14);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelector('#waFont').value = state.activeWordArtFont;
        body.querySelectorAll('.wa-direct').forEach(function (b) {
          b.addEventListener('click', function () {
            var cls = b.dataset.cls;
            var font = body.querySelector('#waFont').value;
            var sz = body.querySelector('#waSize').value || 24;
            EWE.ui.closeModal();
            applyWordArtDirect(cls, font, sz);
          });
        });
      }
    });
  }

  function pElMatchesSizePt(el, targetPt) {
    if (!el) return false;
    var cs = global.getComputedStyle(el);
    var curPt = Math.round(parseFloat(cs.fontSize || '14') * 0.75);
    return Math.abs(curPt - targetPt) <= 1;
  }

  function pElMatchesFont(el, targetFontVal) {
    if (!el || !targetFontVal) return true;
    var primary = targetFontVal.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
    var cs = global.getComputedStyle(el);
    var fam = (cs && cs.fontFamily ? cs.fontFamily : '').toLowerCase();
    return fam.indexOf(primary) !== -1;
  }

  function pElMatchesColor(el, targetHex) {
    if (!el || !el.style || !el.style.color) return false;
    var tmp = el.style.color.toLowerCase();
    if (tmp === targetHex.toLowerCase()) return true;
    var m = tmp.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!m) return false;
    var hex = '#' + [Number(m[1]), Number(m[2]), Number(m[3])].map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
    return hex.toLowerCase() === targetHex.toLowerCase();
  }

  function onLiveTextCommitted(insertedText) {
    if (state.isApplyingLiveStyle) return;
    var hasPendingStyle = (
      state.multiColorMode !== 'off' ||
      !!state.activeTextColor ||
      !!state.activeWordArtClass ||
      !!state.activeFontSizePt ||
      !!state.activeFontFamily
    );
    if (!hasPendingStyle || !insertedText) return;

    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return;
    var range = sel.getRangeAt(0);
    var node = range.startContainer;
    var offset = range.startOffset;
    if (!node || node.nodeType !== 3 || !isNodeInEditor(node)) return;

    var len = insertedText.length;
    if (len <= 0 || offset < len) return;

    state.isApplyingLiveStyle = true;
    try {
      if (state.multiColorMode === 'letter') {
        var r = global.document.createRange();
        r.setStart(node, offset - len);
        r.setEnd(node, offset);
        sel.removeAllRanges();
        sel.addRange(r);
        global.document.execCommand('insertHTML', false, buildMultiColorHtml(insertedText, true));
      } else if (state.multiColorMode === 'word') {
        var before = node.textContent.slice(0, offset);
        var m = before.match(/([^\s]+)([\s,।.?!;:\-)])$/);
        if (m) {
          var wordStart = offset - m[1].length - m[2].length;
          var rw = global.document.createRange();
          rw.setStart(node, wordStart);
          rw.setEnd(node, offset);
          sel.removeAllRanges();
          sel.addRange(rw);
          global.document.execCommand('insertHTML', false, buildMultiColorHtml(m[1], false) + m[2]);
        }
      } else if (state.activeWordArtClass) {
        var pEl = node.parentElement;
        if (!pEl || !pEl.classList.contains(state.activeWordArtClass)) {
          var rwa = global.document.createRange();
          rwa.setStart(node, offset - len);
          rwa.setEnd(node, offset);
          sel.removeAllRanges();
          sel.addRange(rwa);
          var span = global.document.createElement('span');
          span.className = state.activeWordArtClass;
          span.style.fontSize = state.activeWordArtSize + 'pt';
          span.style.fontFamily = state.activeWordArtFont;
          span.textContent = insertedText;
          rwa.deleteContents();
          rwa.insertNode(span);
          var nr = global.document.createRange();
          nr.selectNodeContents(span);
          nr.collapse(false);
          sel.removeAllRanges();
          sel.addRange(nr);
        }
      } else {
        var pCur = node.parentElement;
        var needColor = state.activeTextColor && !pElMatchesColor(pCur, state.activeTextColor);
        var needSize = state.activeFontSizePt && !pElMatchesSizePt(pCur, state.activeFontSizePt);
        var needFont = state.activeFontFamily && !pElMatchesFont(pCur, state.activeFontFamily);
        if (needColor || needSize || needFont) {
          var rc = global.document.createRange();
          rc.setStart(node, offset - len);
          rc.setEnd(node, offset);
          var sSpan = global.document.createElement('span');
          if (state.activeTextColor) sSpan.style.color = state.activeTextColor;
          if (state.activeFontSizePt) sSpan.style.fontSize = state.activeFontSizePt + 'pt';
          if (state.activeFontFamily) sSpan.style.fontFamily = state.activeFontFamily;
          sSpan.textContent = insertedText;
          rc.deleteContents();
          rc.insertNode(sSpan);
          var nrc = global.document.createRange();
          nrc.selectNodeContents(sSpan);
          nrc.collapse(false);
          sel.removeAllRanges();
          sel.addRange(nrc);
        }
      }
    } finally {
      state.isApplyingLiveStyle = false;
    }
  }

  function changeSelectionCase() {
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed) {
      EWE.ui.showToast('ইংরেজি লেখা সিলেক্ট করুন');
      return;
    }
    var txt = sel.toString();
    var next = txt;
    if (txt === txt.toUpperCase()) {
      next = txt.toLowerCase();
    } else if (txt === txt.toLowerCase()) {
      next = txt.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    } else {
      next = txt.toUpperCase();
    }
    execFormat('insertText', next);
  }

  function convertSelectionDigits() {
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed) {
      EWE.ui.showToast('সংখ্যা রূপান্তর করতে লেখা সিলেক্ট করুন');
      return;
    }
    var txt = sel.toString();
    var hasEn = /[0-9]/.test(txt);
    var converted = hasEn ? EWE.avro.toBanglaDigits(txt) : EWE.avro.toEnglishDigits(txt);
    execFormat('insertText', converted);
  }

  function openLineSpacingModal() {
    EWE.doc.saveSelection();
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var curLh = ps.lineHeight || '1.15';
    var curBefore = ps.paraBeforePt !== undefined ? ps.paraBeforePt : 0;
    var curAfter = ps.paraAfterPt !== undefined ? ps.paraAfterPt : 0;

    var presets = [
      ['0', '0 (একদম গায়ে গায়ে)'],
      ['1.0', '1.0 (Single)'],
      ['1.15', '1.15 (Normal)'],
      ['1.5', '1.5'],
      ['2.0', '2.0 (Double)'],
      ['2.5', '2.5'],
      ['3.0', '3.0']
    ];
    var pHtml = presets.map(function (p) {
      return '<button type="button" class="btn btn-sm ls-pre" data-lh="' + p[0] + '">' + p[1] + '</button>';
    }).join('');

    EWE.ui.openModal({
      title: '↕ লাইন স্পেস (০ থেকে ৩.০ পর্যন্ত)',
      html:
        '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + pHtml + '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">কাস্টম লাইন স্পেস (0 – 3.0): <strong id="lsValLbl">' + curLh + '</strong></label>' +
          '<input id="lsRange" type="range" min="0" max="3" step="0.05" value="' + (curLh === '0.95' ? '0' : curLh) + '" />' +
          '<input id="lsCustom" class="form-input" type="number" step="0.05" min="0" max="3.5" value="' + (curLh === '0.95' ? '0' : curLh) + '" />' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">প্যারাগ্রাফের আগে ফাঁকা (pt)</label><input id="lsBefore" class="form-input" type="number" min="0" max="40" value="' + curBefore + '" /></div>' +
          '<div class="field-group"><label class="field-label">Enter-এর পর ফাঁকা (pt)</label><input id="lsAfter" class="form-input" type="number" min="0" max="40" value="' + curAfter + '" /></div>' +
        '</div>',
      buttons: [
        {
          label: 'Apply Line Space',
          className: 'btn btn-primary',
          onClick: function () {
            var rawVal = Number(global.document.getElementById('lsCustom').value);
            var appliedLh = rawVal <= 0 ? '0.95' : String(Math.max(0.85, Math.min(3.5, rawVal)));
            var b = Math.max(0, Number(global.document.getElementById('lsBefore').value) || 0);
            var a = Math.max(0, Number(global.document.getElementById('lsAfter').value) || 0);
            if (rawVal <= 0) { b = 0; a = 0; }

            ps.lineHeight = appliedLh;
            ps.paraBeforePt = b;
            ps.paraAfterPt = a;

            global.document.documentElement.style.setProperty('--doc-lh', appliedLh);
            global.document.documentElement.style.setProperty('--p-before', b + 'pt');
            global.document.documentElement.style.setProperty('--p-after', a + 'pt');

            global.document.querySelectorAll('#pagesContainer .doc-page-body').forEach(function (body) {
              body.style.lineHeight = appliedLh;
              body.querySelectorAll('p,h1,h2,h3,li').forEach(function (el) {
                el.style.lineHeight = appliedLh;
                el.style.marginTop = b + 'pt';
                el.style.marginBottom = a + 'pt';
              });
            });

            EWE.ui.closeModal();
            EWE.doc.markDirty('Line Spacing');
            EWE.pagination.scheduleReflow();
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        var rng = body.querySelector('#lsRange');
        var num = body.querySelector('#lsCustom');
        var lbl = body.querySelector('#lsValLbl');
        var sync = function (v) {
          rng.value = v;
          num.value = v;
          lbl.textContent = v;
          if (Number(v) <= 0) {
            body.querySelector('#lsBefore').value = '0';
            body.querySelector('#lsAfter').value = '0';
          }
        };
        rng.addEventListener('input', function () { sync(rng.value); });
        num.addEventListener('input', function () { sync(num.value); });
        body.querySelectorAll('.ls-pre').forEach(function (btn) {
          btn.addEventListener('click', function () { sync(btn.dataset.lh); });
        });
      }
    });
  }

  function openIndentTabModal() {
    EWE.doc.saveSelection();
    var blk = getClosestBlock();
    var fl = (blk && parseInt(blk.style.textIndent || '0', 10)) || 0;
    var ml = (blk && parseInt(blk.style.marginLeft || '0', 10)) || 0;
    var mr = (blk && parseInt(blk.style.marginRight || '0', 10)) || 0;

    EWE.ui.openModal({
      title: 'Indent & Tab Stop',
      html:
        '<div class="field-group"><label class="field-label">First Line Indent (px)</label><input id="inFirst" class="form-input" type="number" value="' + fl + '" /></div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Left Indent (px)</label><input id="inLeft" class="form-input" type="number" min="0" value="' + ml + '" /></div>' +
          '<div class="field-group"><label class="field-label">Right Indent (px)</label><input id="inRight" class="form-input" type="number" min="0" value="' + mr + '" /></div>' +
        '</div>' +
        '<button id="btnInsertTabStop" class="btn btn-sm" type="button" style="align-self:flex-start;">↦ Insert Tab Space (4 spaces)</button>',
      buttons: [
        {
          label: 'Apply',
          className: 'btn btn-primary',
          onClick: function () {
            var f = global.document.getElementById('inFirst').value || 0;
            var l = global.document.getElementById('inLeft').value || 0;
            var r = global.document.getElementById('inRight').value || 0;
            EWE.ui.closeModal();
            EWE.doc.restoreSelection();
            var target = getClosestBlock();
            if (target) {
              target.style.textIndent = f + 'px';
              target.style.marginLeft = l + 'px';
              target.style.marginRight = r + 'px';
              EWE.doc.markDirty('Indent');
            }
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelector('#btnInsertTabStop').addEventListener('click', function () {
          EWE.ui.closeModal();
          EWE.doc.insertHtmlAtCaret('&nbsp;&nbsp;&nbsp;&nbsp;');
        });
      }
    });
  }

  function applyNumberListStyle(listStyleType) {
    var sel = ensureActiveSelection();
    if (listStyleType === 'none') {
      execFormat('insertOrderedList');
      return;
    }
    var node = sel && sel.anchorNode;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    var existingOl = el && el.closest && el.closest('ol');
    if (!existingOl) {
      execFormat('insertOrderedList');
      sel = global.getSelection();
      node = sel && sel.anchorNode;
      el = node && (node.nodeType === 1 ? node : node.parentElement);
      existingOl = el && el.closest && el.closest('ol');
    }
    if (existingOl) {
      existingOl.style.listStyleType = listStyleType;
      existingOl.style.paddingLeft = '28px';
      EWE.doc.markDirty('Numbered List');
    }
  }

  function openNumberListModal() {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: 'তালিকা ও নম্বর ধরন নির্বাচন করুন',
      html:
        '<div class="modal-grid-2">' +
          '<button class="btn num-opt" data-lst="bangla-num" type="button">১. ২. ৩. (বাংলা)</button>' +
          '<button class="btn num-opt" data-lst="bangla-paren" type="button">১) ২) ৩) (বাংলা)</button>' +
          '<button class="btn num-opt" data-lst="bangla-alpha" type="button">ক. খ. গ. (বর্ণমালা)</button>' +
          '<button class="btn num-opt" data-lst="decimal" type="button">1. 2. 3. (English)</button>' +
          '<button class="btn num-opt" data-lst="upper-alpha" type="button">A. B. C.</button>' +
          '<button class="btn num-opt" data-lst="lower-alpha" type="button">a. b. c.</button>' +
          '<button class="btn num-opt" data-lst="upper-roman" type="button">I. II. III.</button>' +
          '<button class="btn num-opt" data-lst="lower-roman" type="button">i. ii. iii.</button>' +
          '<button class="btn btn-danger-soft num-opt" data-lst="none" type="button" style="grid-column:1/-1;">✕ নম্বর বন্ধ করুন (Normal Text)</button>' +
        '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.num-opt').forEach(function (b) {
          b.addEventListener('click', function () {
            var style = b.dataset.lst;
            EWE.ui.closeModal();
            applyNumberListStyle(style);
          });
        });
      }
    });
  }

  function insertChecklist() {
    EWE.doc.insertHtmlAtCaret(
      '<ul class="ewe-checklist">' +
        '<li><input type="checkbox" /> <span>কাজ ১</span></li>' +
        '<li><input type="checkbox" /> <span>কাজ ২</span></li>' +
      '</ul><p><br></p>'
    );
  }

  function addCustomFontsToDropdown(fontNames) {
    var selects = [
      global.document.getElementById('selFontFamily'),
      global.document.getElementById('setDefaultFont')
    ];
    selects.forEach(function (sel) {
      if (!sel) return;
      fontNames.forEach(function (name) {
        var val = "'" + name + "', sans-serif";
        var exists = Array.prototype.some.call(sel.options, function (o) { return o.text === name; });
        if (!exists) {
          var opt = global.document.createElement('option');
          opt.value = val;
          opt.textContent = name + ' (Custom)';
          sel.appendChild(opt);
        }
      });
    });
  }

  function triggerInstallCustomFont() {
    var inp = global.document.getElementById('hiddenFontInput');
    if (!inp) return;
    inp.onchange = function () {
      var file = inp.files && inp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        EWE.storage.saveCustomFont(file.name, reader.result).then(function (fontName) {
          addCustomFontsToDropdown([fontName]);
          EWE.ui.showToast('ফন্ট ইনস্টল হয়েছে: ' + fontName);
        }).catch(function () {
          EWE.ui.showToast('ফন্ট ইনস্টল ব্যর্থ হয়েছে');
        });
      };
      reader.readAsDataURL(file);
      inp.value = '';
    };
    inp.click();
  }

  function openFontManagerModal() {
    EWE.ui.openModal({
      title: '🔤 Font Manager',
      html:
        '<p class="muted-note">অফলাইনে Kalpurush, Nikosh, SolaimanLipi, Siyam Rupali, AdorshoLipi, Noto, Times New Roman, Arial, Calibri, Garamond সহ সব ফন্ট বান্ডল করা আছে।</p>' +
        '<p class="muted-note">চাইলে আপনার ফোন থেকে নিজের পছন্দের .TTF / .OTF ফন্ট যোগ করতে পারেন:</p>',
      buttons: [
        {
          label: '+ ফোন থেকে ফন্ট ইনস্টল করুন',
          className: 'btn btn-primary',
          onClick: function () {
            EWE.ui.closeModal();
            triggerInstallCustomFont();
          }
        },
        { label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function syncFontSelectFromComputed(cs) {
    var selEl = global.document.getElementById('selFontFamily');
    if (!selEl || !cs || !cs.fontFamily) return;
    var fam = cs.fontFamily.toLowerCase();
    for (var i = 0; i < selEl.options.length; i++) {
      var first = selEl.options[i].value.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
      if (first && fam.indexOf(first) !== -1) {
        selEl.selectedIndex = i;
        break;
      }
    }
  }

  function refreshToolbarState() {
    var q = function (cmd) {
      try { return global.document.queryCommandState(cmd); } catch (e) { return false; }
    };
    var toggle = function (id, active) {
      var el = global.document.getElementById(id);
      if (el) el.classList.toggle('active', !!active);
    };

    var boldOn = q('bold');
    var italicOn = q('italic');
    var underOn = q('underline');
    var alignL = q('justifyLeft');
    var alignC = q('justifyCenter');
    var alignR = q('justifyRight');
    var alignJ = q('justifyFull');

    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount > 0 && isNodeInEditor(sel.anchorNode)) {
      var el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
      if (el) {
        var cs = global.getComputedStyle(el);
        if (Number(cs.fontWeight) >= 600 || cs.fontWeight === 'bold') boldOn = true;
        if (cs.fontStyle === 'italic') italicOn = true;
        if ((cs.textDecorationLine || '').indexOf('underline') !== -1) underOn = true;
        var ta = cs.textAlign;
        if (ta === 'center') { alignC = true; alignL = alignR = alignJ = false; }
        else if (ta === 'right') { alignR = true; alignL = alignC = alignJ = false; }
        else if (ta === 'justify') { alignJ = true; alignL = alignC = alignR = false; }

        if (Date.now() > state.skipSizeRefreshUntil) {
          if (cs.fontSize) {
            var ptVal = Math.max(1, Math.min(72, Math.round(parseFloat(cs.fontSize) * 0.75)));
            state.currentSizePt = ptVal;
            updateSizeSelectReadout(ptVal);
          }
          syncFontSelectFromComputed(cs);
        }
      }
    }

    ['btnBold', 'sqBold'].forEach(function (id) { toggle(id, boldOn); });
    ['btnItalic', 'sqItalic'].forEach(function (id) { toggle(id, italicOn); });
    ['btnUnderline', 'sqUnderline'].forEach(function (id) { toggle(id, underOn); });
    toggle('btnStrike', q('strikeThrough'));
    toggle('btnSub', q('subscript'));
    toggle('btnSuper', q('superscript'));
    ['btnAlignLeft', 'sqAlignLeft'].forEach(function (id) { toggle(id, alignL); });
    ['btnAlignCenter', 'sqAlignCenter'].forEach(function (id) { toggle(id, alignC); });
    ['btnAlignRight', 'sqAlignRight'].forEach(function (id) { toggle(id, alignR); });
    ['btnAlignJustify', 'sqAlignJustify'].forEach(function (id) { toggle(id, alignJ); });
  }

  function preventToolbarFocusSteal() {
    ['editorRibbon', 'editorTopBar', 'contextHfBar', 'selectionQuickBar'].forEach(function (barId) {
      var bar = global.document.getElementById(barId);
      if (!bar) return;
      ['mousedown', 'pointerdown'].forEach(function (evName) {
        bar.addEventListener(evName, function (e) {
          var btn = e.target.closest('button');
          if (btn && btn.id !== 'btnUndo' && btn.id !== 'btnRedo') {
            e.preventDefault();
          }
        });
      });
    });
  }

  function selectAllInEditor() {
    var active = EWE.doc.getActivePageBody();
    var bodies = global.document.querySelectorAll('#pagesContainer .doc-page-body');
    var target = (active && isNodeInEditor(active)) ? active : bodies[0];
    if (!target) return;
    target.focus();

    var sel = global.getSelection && global.getSelection();
    if (!sel) return;
    var range = global.document.createRange();
    if (target.classList.contains('doc-page-body') && bodies.length > 1) {
      range.setStart(bodies[0], 0);
      var lastBody = bodies[bodies.length - 1];
      range.setEnd(lastBody, lastBody.childNodes.length);
    } else {
      range.selectNodeContents(target);
    }
    sel.removeAllRanges();
    sel.addRange(range);
    EWE.doc.saveSelection();
    refreshToolbarState();
    EWE.ui.showToast('সব লেখা সিলেক্ট হয়েছে');
  }

  function performQuickClipboard(action) {
    var sel = ensureActiveSelection();
    if (action === 'copy' || action === 'cut') {
      var txt = sel ? sel.toString() : '';
      if (!txt) {
        EWE.ui.showToast('আগে লেখা সিলেক্ট করুন');
        return;
      }
      if (global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard.writeText(txt).catch(function () {});
      }
      try { global.document.execCommand(action); } catch (e) {}
      if (action === 'cut') {
        EWE.doc.markDirty('Cut');
        EWE.pagination.scheduleReflow();
      }
      EWE.ui.showToast(action === 'copy' ? 'কপি হয়েছে' : 'কাট হয়েছে');
    } else if (action === 'paste') {
      if (global.navigator.clipboard && global.navigator.clipboard.readText) {
        global.navigator.clipboard.readText().then(function (clipText) {
          if (clipText) EWE.doc.insertHtmlAtCaret(clipText.replace(/</g, '&lt;').replace(/\r?\n/g, '<br>'));
          else EWE.ui.showToast('ক্লিপবোর্ড খালি');
        }).catch(function () {
          try { global.document.execCommand('paste'); } catch (e) {}
        });
      } else {
        try { global.document.execCommand('paste'); } catch (e) {}
      }
    }
  }

  function hookBuiltInAvroCommit() {
    if (!EWE.avro || typeof EWE.avro.commitBuffer !== 'function' || EWE.avro._eweHooked) return;
    var origCommit = EWE.avro.commitBuffer;
    EWE.avro.commitBuffer = function (trailingChar) {
      var committed = origCommit.call(EWE.avro, trailingChar);
      if (committed) onLiveTextCommitted(committed);
      return committed;
    };
    EWE.avro._eweHooked = true;
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    populateFontSizeSelect();
    preventToolbarFocusSteal();
    hookBuiltInAvroCommit();

    bindHoldStepper(byId('btnFontDec'), -1);
    bindHoldStepper(byId('btnFontInc'), 1);
    bindHoldStepper(byId('sqFontDec'), -1);
    bindHoldStepper(byId('sqFontInc'), 1);

    var selSize = byId('selFontSize');
    if (selSize) {
      selSize.addEventListener('change', function (e) {
        setFontSizePt(e.target.value);
      });
    }

    byId('selFontFamily').addEventListener('change', function (e) {
      setFontFamily(e.target.value);
    });
    byId('btnOpenFontManager').addEventListener('click', openFontManagerModal);
    byId('btnSettingsInstallFont').addEventListener('click', triggerInstallCustomFont);

    byId('btnBold').addEventListener('click', function () { execFormat('bold'); });
    byId('btnItalic').addEventListener('click', function () { execFormat('italic'); });
    byId('btnUnderline').addEventListener('click', function () { execFormat('underline'); });
    byId('sqBold').addEventListener('click', function () { execFormat('bold'); });
    byId('sqItalic').addEventListener('click', function () { execFormat('italic'); });
    byId('sqUnderline').addEventListener('click', function () { execFormat('underline'); });

    byId('btnDoubleUnderline').addEventListener('click', function () {
      wrapSelectionWithSpanStyle({ textDecoration: 'underline double' });
    });
    byId('btnStrike').addEventListener('click', function () { execFormat('strikeThrough'); });
    byId('btnSub').addEventListener('click', function () { execFormat('subscript'); });
    byId('btnSuper').addEventListener('click', function () { execFormat('superscript'); });

    byId('btnTextColorMenu').addEventListener('click', openTextColorModal);
    byId('sqTextColorBtn').addEventListener('click', openTextColorModal);
    byId('inpHighlightColor').addEventListener('input', function (e) {
      execFormat('hiliteColor', e.target.value);
    });
    byId('btnMultiColor').addEventListener('click', openMultiColorModal);
    byId('sqMultiColor').addEventListener('click', openMultiColorModal);

    byId('btnOpenWordArt').addEventListener('click', openWordArtModal);
    if (byId('btnInsertWordArt')) {
      byId('btnInsertWordArt').addEventListener('click', openWordArtModal);
    }
    byId('btnChangeCase').addEventListener('click', changeSelectionCase);
    byId('btnClearFormat').addEventListener('click', clearAllFormatting);
    byId('sqClearFormat').addEventListener('click', clearAllFormatting);

    if (byId('btnQuickTab')) {
      byId('btnQuickTab').addEventListener('click', function () {
        EWE.doc.insertHtmlAtCaret('&nbsp;&nbsp;&nbsp;&nbsp;');
      });
    }
    if (byId('btnQuickSelectAll')) {
      byId('btnQuickSelectAll').addEventListener('click', selectAllInEditor);
    }
    if (byId('btnQuickPaste')) {
      byId('btnQuickPaste').addEventListener('click', function () { performQuickClipboard('paste'); });
    }

    byId('selParaStyle').addEventListener('change', function (e) {
      var val = e.target.value;
      if (val === 'title') {
        execFormat('formatBlock', 'H1');
        wrapSelectionWithSpanStyle({ fontSize: '24pt', fontWeight: '700' });
      } else if (val === 'subtitle') {
        execFormat('formatBlock', 'H2');
        wrapSelectionWithSpanStyle({ fontSize: '16pt', color: '#4b5563' });
      } else if (val === 'h1' || val === 'h2' || val === 'h3' || val === 'p') {
        execFormat('formatBlock', val.toUpperCase());
      }
    });

    byId('btnAlignLeft').addEventListener('click', function () { applyBlockAlignment('justifyLeft', 'left'); });
    byId('btnAlignCenter').addEventListener('click', function () { applyBlockAlignment('justifyCenter', 'center'); });
    byId('btnAlignRight').addEventListener('click', function () { applyBlockAlignment('justifyRight', 'right'); });
    byId('btnAlignJustify').addEventListener('click', function () { applyBlockAlignment('justifyFull', 'justify'); });
    byId('sqAlignLeft').addEventListener('click', function () { applyBlockAlignment('justifyLeft', 'left'); });
    byId('sqAlignCenter').addEventListener('click', function () { applyBlockAlignment('justifyCenter', 'center'); });
    byId('sqAlignRight').addEventListener('click', function () { applyBlockAlignment('justifyRight', 'right'); });
    if (byId('sqAlignJustify')) {
      byId('sqAlignJustify').addEventListener('click', function () { applyBlockAlignment('justifyFull', 'justify'); });
    }

    byId('btnLineSpacing').addEventListener('click', openLineSpacingModal);
    byId('btnOutdent').addEventListener('click', function () { execFormat('outdent'); });
    byId('btnIndent').addEventListener('click', function () { execFormat('indent'); });
    byId('btnIndentModal').addEventListener('click', openIndentTabModal);

    byId('btnTextDir').addEventListener('click', function () {
      var blk = getClosestBlock();
      if (blk) {
        blk.dir = blk.dir === 'rtl' ? 'ltr' : 'rtl';
        EWE.doc.markDirty('Direction');
      }
    });
    byId('btnConvertDigits').addEventListener('click', convertSelectionDigits);

    byId('btnBulletList').addEventListener('click', function () { execFormat('insertUnorderedList'); });
    byId('btnNumberList').addEventListener('click', openNumberListModal);
    byId('btnChecklist').addEventListener('click', insertChecklist);

    byId('sqCut').addEventListener('click', function () { performQuickClipboard('cut'); });
    byId('sqCopy').addEventListener('click', function () { performQuickClipboard('copy'); });
    byId('sqPaste').addEventListener('click', function () { performQuickClipboard('paste'); });
    if (byId('sqSelectAll')) {
      byId('sqSelectAll').addEventListener('click', selectAllInEditor);
    }
    byId('sqToggleGoogleBar').addEventListener('click', function () {
      if (EWE.app && typeof EWE.app.toggleGoogleSelectionBar === 'function') {
        EWE.app.toggleGoogleSelectionBar();
      }
    });
  }

  EWE.formatting = {
    init: init,
    execFormat: execFormat,
    setFontSizePt: setFontSizePt,
    setFontFamily: setFontFamily,
    stepFontSize: stepFontSize,
    selectAllInEditor: selectAllInEditor,
    refreshToolbarState: refreshToolbarState,
    addCustomFontsToDropdown: addCustomFontsToDropdown,
    onLiveTextCommitted: onLiveTextCommitted
  };
})(window);
