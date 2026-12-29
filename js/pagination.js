/* ==========================================================================
   EASY WORD EDITOR - Dual-Mode Auto Pagination (Mobile & Print),
   Header/Footer Toggle, Left & Right Margin Notes, Backspace Page Merge
   Shared Namespace: window.EWE.pagination
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var MM_TO_PX = 96 / 25.4;

  var state = {
    mode: 'mobile', // 'mobile' | 'print'
    zoom: 100,
    isComposing: false,
    reflowTimer: null,
    isReflowing: false,
    panLocked: false,
    activeHfZone: 'header',
    activeHfPage: 1,
    quickBarDismissed: false
  };

  function mmToPx(mm) {
    return Math.round(Number(mm || 0) * MM_TO_PX);
  }

  function pxToMm(px) {
    return Number((Number(px || 0) / MM_TO_PX).toFixed(1));
  }

  function getPageMetrics(doc) {
    var ps = doc.pageSetup;
    var wMm = ps.orientation === 'landscape' ? ps.heightMm : ps.widthMm;
    var hMm = ps.orientation === 'landscape' ? ps.widthMm : ps.heightMm;
    var m = ps.margins;

    return {
      widthMm: wMm,
      heightMm: hMm,
      widthPx: mmToPx(wMm),
      heightPx: mmToPx(hMm),
      topMm: Math.max(0, Number(m.top || 0)),
      bottomMm: Math.max(0, Number(m.bottom || 0)),
      leftMm: Math.max(0, Number(m.left || 0) + Number(m.gutter || 0)),
      rightMm: Math.max(0, Number(m.right || 0)),
      stampGapMm: Math.max(0, Number(ps.stampGapMm || 0))
    };
  }

  function getMobileMaxBodyHeight(metrics) {
    return Math.max(480, Math.min(620, Math.round((metrics ? metrics.heightPx : 1122) * 0.50)));
  }

  function formatPageNumber(pnCfg, pageIdx, totalPages) {
    if (!pnCfg || !pnCfg.enabled) return '';
    if (pnCfg.diffFirstPage && pageIdx === 1) return '';

    var offset = (Number(pnCfg.startFrom) || 1) - 1;
    var displayNum = pageIdx + offset;
    var displayTotal = totalPages + offset;
    var fmt = pnCfg.format || 'page-x-of-n';

    if (fmt === '1') return String(displayNum);
    if (fmt === 'bn-1') return EWE.avro ? EWE.avro.toBanglaDigits(displayNum) : String(displayNum);
    if (fmt === 'bn-x-of-n') {
      var bnCur = EWE.avro ? EWE.avro.toBanglaDigits(displayNum) : displayNum;
      var bnTot = EWE.avro ? EWE.avro.toBanglaDigits(displayTotal) : displayTotal;
      return 'পৃষ্ঠা ' + bnCur + ' / ' + bnTot;
    }
    if (fmt === 'roman') {
      var romans = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
      return romans[displayNum] || String(displayNum);
    }
    return 'Page ' + displayNum + ' of ' + displayTotal;
  }

  function applyBodyStyleToElement(bodyEl, doc) {
    var ps = doc.pageSetup;
    var lh = ps.lineHeight || '1.15';
    var pBefore = ps.paraBeforePt !== undefined ? ps.paraBeforePt : 0;
    var pAfter = ps.paraAfterPt !== undefined ? ps.paraAfterPt : 0;

    global.document.documentElement.style.setProperty('--doc-lh', String(lh));
    global.document.documentElement.style.setProperty('--p-before', pBefore + 'pt');
    global.document.documentElement.style.setProperty('--p-after', pAfter + 'pt');

    bodyEl.style.fontFamily = doc.defaultFont || "'Kalpurush', sans-serif";
    bodyEl.style.fontSize = (doc.defaultFontSizePt || 14) + 'pt';
    bodyEl.style.lineHeight = String(lh);

    bodyEl.classList.remove('cols-2', 'cols-3', 'cols-divider');
    if (ps.columns && ps.columns.count > 1) {
      bodyEl.classList.add('cols-' + ps.columns.count);
      bodyEl.style.columnGap = (ps.columns.gapMm || 8) + 'mm';
      if (ps.columns.divider) bodyEl.classList.add('cols-divider');
    } else {
      bodyEl.style.columnGap = '';
    }
  }

  function makePageNumberBadge(pnCfg, pageNumber, totalPages) {
    var pNum = global.document.createElement('span');
    pNum.className = 'doc-page-number';
    pNum.textContent = formatPageNumber(pnCfg, pageNumber, totalPages);
    pNum.title = 'পেজ নম্বরের অবস্থান পরিবর্তন করতে ট্যাপ করুন';
    pNum.addEventListener('click', function (e) {
      e.stopPropagation();
      if (EWE.layout && typeof EWE.layout.openPageNumberModal === 'function') {
        EWE.layout.openPageNumberModal();
      }
    });
    return pNum;
  }

  function showHfContextBar(zone, pageNumber) {
    state.activeHfZone = zone;
    state.activeHfPage = pageNumber || 1;
    var bar = global.document.getElementById('contextHfBar');
    var lbl = global.document.getElementById('hfContextLabel');
    if (lbl) lbl.textContent = zone === 'header' ? 'Header:' : 'Footer:';
    if (bar) bar.hidden = false;
  }

  function hideHfContextBar() {
    var bar = global.document.getElementById('contextHfBar');
    if (bar) bar.hidden = true;
  }

  function buildHfZone(zone, doc, pageNumber, totalPages) {
    var ps = doc.pageSetup;
    var pnCfg = ps.pageNumber || { enabled: false, position: 'bottom-right' };
    var pnPos = pnCfg.position || 'bottom-right';
    var isHeader = zone === 'header';
    var targetPrefix = isHeader ? 'top-' : 'bottom-';
    var pnInThisZone = pnCfg.enabled && pnPos.indexOf(targetPrefix) === 0;
    var pnCol = pnInThisZone ? (pnPos.split('-')[1] || 'right') : '';

    var wrap = global.document.createElement('div');
    wrap.className = isHeader ? 'doc-header-zone' : 'doc-footer-zone';

    var slots = [
      { key: 'left', prop: isHeader ? 'headerLeft' : 'footerLeft', cls: 'doc-hf-left', align: 'left' },
      { key: 'center', prop: isHeader ? 'headerCenter' : 'footerCenter', cls: 'doc-hf-center', align: 'center' },
      { key: 'right', prop: isHeader ? 'headerRight' : 'footerRight', cls: 'doc-hf-right', align: 'right' }
    ];

    slots.forEach(function (s) {
      var colWrap = global.document.createElement('div');
      colWrap.style.minWidth = '0';
      colWrap.style.textAlign = s.align;

      var slotEl = global.document.createElement('div');
      slotEl.className = 'doc-hf-slot ' + s.cls;
      slotEl.dataset.hfZone = zone;
      slotEl.dataset.hfPos = s.key;
      slotEl.contentEditable = doc.locked ? 'false' : 'true';
      slotEl.textContent = ps[s.prop] || '';

      slotEl.addEventListener('focus', function () {
        showHfContextBar(zone, pageNumber);
      });

      attachAvroEditable(slotEl, function () {
        ps[s.prop] = slotEl.textContent;
        if (isHeader) {
          ps.headerText = [ps.headerLeft, ps.headerCenter, ps.headerRight].filter(Boolean).join(' | ');
        } else {
          ps.footerText = [ps.footerLeft, ps.footerCenter, ps.footerRight].filter(Boolean).join(' | ');
        }
        syncHeadersAndFooters(pageNumber);
        EWE.doc.markDirty();
      });

      colWrap.appendChild(slotEl);
      if (pnInThisZone && pnCol === s.key) {
        colWrap.appendChild(makePageNumberBadge(pnCfg, pageNumber, totalPages));
      }
      wrap.appendChild(colWrap);
    });

    return wrap;
  }

  function buildPageElement(pageNumber, totalPages, doc, metrics) {
    var ps = doc.pageSetup;
    var pnCfg = ps.pageNumber || { enabled: false, position: 'bottom-right', format: 'page-x-of-n' };
    var pnPos = pnCfg.position || 'bottom-right';
    var pnInHeader = pnCfg.enabled && pnPos.indexOf('top-') === 0;
    var pnInFooter = pnCfg.enabled && pnPos.indexOf('bottom-') === 0;

    var hasHeaderContent = !!(ps.headerEnabled || pnInHeader);
    var hasFooterContent = !!(ps.footerEnabled || pnInFooter);

    var bgCss = ps.pageBgCss || ps.pageColor || '#ffffff';
    global.document.documentElement.style.setProperty('--paper-bg', bgCss);

    var page = global.document.createElement('div');
    page.className = 'doc-page';
    page.dataset.pageIndex = String(pageNumber);
    page.style.background = bgCss;

    if (state.mode === 'print') {
      var topPadMm = hasHeaderContent ? Math.min(metrics.topMm, 12.7) : metrics.topMm;
      var botPadMm = hasFooterContent ? Math.min(metrics.bottomMm, 12.7) : metrics.bottomMm;

      page.style.width = metrics.widthPx + 'px';
      page.style.minHeight = metrics.heightPx + 'px';
      page.style.height = metrics.heightPx + 'px';
      page.style.paddingTop = topPadMm + 'mm';
      page.style.paddingBottom = botPadMm + 'mm';
      page.style.paddingLeft = metrics.leftMm + 'mm';
      page.style.paddingRight = metrics.rightMm + 'mm';
      page.style.display = 'flex';
      page.style.flexDirection = 'column';
      page.dataset.padTopMm = String(topPadMm);
      page.dataset.padBotMm = String(botPadMm);
    } else {
      page.classList.add('mobile-reflow-page');
    }

    if (ps.pageBorder && ps.pageBorder.enabled) {
      var borderDiv = global.document.createElement('div');
      borderDiv.className = 'doc-page-border-frame';
      borderDiv.style.border = (ps.pageBorder.widthPx || 1) + 'px ' + (ps.pageBorder.style || 'solid') + ' ' + (ps.pageBorder.color || '#111827');
      page.appendChild(borderDiv);
    }

    if (ps.watermark && ps.watermark.type && ps.watermark.type !== 'none') {
      var wm = global.document.createElement('div');
      wm.className = 'doc-watermark';
      if (ps.watermark.type === 'text' && ps.watermark.text) {
        var span = global.document.createElement('span');
        span.className = 'doc-watermark-text';
        span.textContent = ps.watermark.text;
        span.style.opacity = String(ps.watermark.opacity || 0.12);
        wm.appendChild(span);
      } else if (ps.watermark.type === 'image' && ps.watermark.imageData) {
        var img = global.document.createElement('img');
        img.src = ps.watermark.imageData;
        img.style.opacity = String(ps.watermark.opacity || 0.14);
        wm.appendChild(img);
      }
      page.appendChild(wm);
    }

    if (state.mode === 'print') {
      var guide = global.document.createElement('div');
      guide.className = 'margin-guide-box';
      guide.style.top = metrics.topMm + 'mm';
      guide.style.bottom = metrics.bottomMm + 'mm';
      guide.style.left = metrics.leftMm + 'mm';
      guide.style.right = metrics.rightMm + 'mm';
      page.appendChild(guide);
    }

    var showLeftMargin = !!ps.leftMarginEnabled;
    if (showLeftMargin && (state.mode === 'mobile' || metrics.leftMm >= 8)) {
      var noteEl = global.document.createElement('div');
      noteEl.className = 'doc-left-margin-note';
      if (state.mode === 'print') {
        noteEl.style.width = Math.max(6, metrics.leftMm - 3) + 'mm';
        noteEl.style.top = metrics.topMm + 'mm';
        noteEl.style.bottom = metrics.bottomMm + 'mm';
      }
      noteEl.contentEditable = doc.locked ? 'false' : 'true';
      noteEl.innerText = ps.leftMarginText || '';
      attachAvroEditable(noteEl, function () {
        doc.pageSetup.leftMarginText = noteEl.innerText;
        syncLeftMarginNotes(pageNumber);
        EWE.doc.markDirty();
      });
      page.appendChild(noteEl);
    }

    var showRightMargin = !!ps.rightMarginEnabled;
    if (showRightMargin && (state.mode === 'mobile' || metrics.rightMm >= 8)) {
      var rNoteEl = global.document.createElement('div');
      rNoteEl.className = 'doc-right-margin-note';
      if (state.mode === 'print') {
        rNoteEl.style.width = Math.max(6, metrics.rightMm - 3) + 'mm';
        rNoteEl.style.top = metrics.topMm + 'mm';
        rNoteEl.style.bottom = metrics.bottomMm + 'mm';
      }
      rNoteEl.contentEditable = doc.locked ? 'false' : 'true';
      rNoteEl.innerText = ps.rightMarginText || '';
      attachAvroEditable(rNoteEl, function () {
        doc.pageSetup.rightMarginText = rNoteEl.innerText;
        syncRightMarginNotes(pageNumber);
        EWE.doc.markDirty();
      });
      if (state.mode === 'print') {
        page.appendChild(rNoteEl);
      } else {
        page.dataset.hasMobileRightNote = '1';
      }
    }

    if (hasHeaderContent) {
      page.appendChild(buildHfZone('header', doc, pageNumber, totalPages));
    }

    if (state.mode === 'print' && pageNumber === 1 && metrics.stampGapMm > 0) {
      var gap = global.document.createElement('div');
      gap.className = 'doc-stamp-gap';
      gap.style.height = metrics.stampGapMm + 'mm';
      gap.textContent = 'স্ট্যাম্পের জন্য ফাঁকা স্থান (' + metrics.stampGapMm + ' mm)';
      page.appendChild(gap);
    }

    var isPageLocked = doc.locked || (Array.isArray(doc.lockedPages) && doc.lockedPages.indexOf(pageNumber) !== -1);
    if (isPageLocked) {
      var lockBadge = global.document.createElement('div');
      lockBadge.className = 'page-lock-badge';
      lockBadge.textContent = doc.locked ? '🔒 Read-Only' : '🛡️ Page Locked';
      page.appendChild(lockBadge);
    }

    var bodyEl = global.document.createElement('div');
    bodyEl.className = 'doc-page-body';
    if (isPageLocked) bodyEl.classList.add('page-locked');
    bodyEl.contentEditable = isPageLocked ? 'false' : 'true';
    bodyEl.setAttribute('spellcheck', 'true');
    bodyEl.style.flex = '1';
    bodyEl.style.minHeight = '0';
    applyBodyStyleToElement(bodyEl, doc);
    attachBodyListeners(bodyEl);
    page.appendChild(bodyEl);

    if (state.mode === 'mobile' && showRightMargin && rNoteEl) {
      page.appendChild(rNoteEl);
    }

    if (hasFooterContent) {
      page.appendChild(buildHfZone('footer', doc, pageNumber, totalPages));
    }

    return page;
  }

  function attachAvroEditable(el, onInputCb) {
    el.addEventListener('beforeinput', function (e) {
      if (EWE.avro && EWE.avro.isEnabled() && e.inputType === 'insertText' && e.data) {
        if (EWE.avro.handleSoftInputText(e.data)) e.preventDefault();
      }
    });
    el.addEventListener('keydown', function (e) {
      if (EWE.avro && EWE.avro.isEnabled()) {
        if (EWE.avro.handleKeyDown(e)) return;
      }
    });
    el.addEventListener('input', onInputCb);
  }

  function syncLeftMarginNotes(sourcePageIdx) {
    var doc = EWE.doc.getCurrent();
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page');
    pages.forEach(function (pg, i) {
      if (i + 1 !== sourcePageIdx) {
        var note = pg.querySelector('.doc-left-margin-note');
        if (note) note.innerText = doc.pageSetup.leftMarginText || '';
      }
    });
  }

  function syncRightMarginNotes(sourcePageIdx) {
    var doc = EWE.doc.getCurrent();
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page');
    pages.forEach(function (pg, i) {
      if (i + 1 !== sourcePageIdx) {
        var note = pg.querySelector('.doc-right-margin-note');
        if (note) note.innerText = doc.pageSetup.rightMarginText || '';
      }
    });
  }

  function syncHeadersAndFooters(sourcePageIdx) {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var pnCfg = ps.pageNumber || { enabled: false };
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page');
    var total = pages.length || 1;
    pages.forEach(function (pg, i) {
      var idx = i + 1;
      if (idx !== sourcePageIdx) {
        var slots = pg.querySelectorAll('.doc-hf-slot');
        slots.forEach(function (sl) {
          var z = sl.dataset.hfZone;
          var pos = sl.dataset.hfPos;
          var key = z + (pos === 'left' ? 'Left' : (pos === 'center' ? 'Center' : 'Right'));
          sl.textContent = ps[key] || '';
        });
      }
      var pn = pg.querySelector('.doc-page-number');
      if (pn) pn.textContent = formatPageNumber(pnCfg, idx, total);
    });
  }

  function isBodyEmpty(bodyEl) {
    if (!bodyEl) return true;
    var txt = (bodyEl.innerText || bodyEl.textContent || '').replace(/[\u200B\u00a0\s]/g, '');
    if (txt.length > 0) return false;
    if (bodyEl.querySelector('img, table, hr, svg')) return false;
    return true;
  }

  function isCaretAtVeryStartOfBody(bodyEl) {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
    var range = sel.getRangeAt(0);
    if (!bodyEl.contains(range.startContainer)) return false;

    var preRange = global.document.createRange();
    preRange.selectNodeContents(bodyEl);
    preRange.setEnd(range.startContainer, range.startOffset);
    var frag = preRange.cloneContents();
    var txt = (frag.textContent || '').replace(/[\u200B\u00a0\s]/g, '');
    if (txt.length > 0) return false;
    if (frag.querySelector && frag.querySelector('img, table, hr, svg')) return false;

    var blocksBefore = frag.querySelectorAll ? frag.querySelectorAll('p, div, h1, h2, h3, li, br') : [];
    if (blocksBefore.length > 1) return false;
    if (blocksBefore.length === 1 && blocksBefore[0].tagName === 'BR') return false;
    return true;
  }

  function placeCaretAtEndOfElement(el) {
    if (!el) return;
    var target = el.lastElementChild || el;
    while (target && target.tagName === 'BR' && target.previousSibling) {
      target = target.previousSibling;
    }
    el.focus();
    var range = global.document.createRange();
    if (target.nodeType === 3) {
      range.setStart(target, target.textContent.length);
    } else {
      range.selectNodeContents(target);
      if (target.lastChild && target.lastChild.nodeType === 1 && target.lastChild.tagName === 'BR') {
        range.setStartBefore(target.lastChild);
      } else {
        range.collapse(false);
      }
    }
    range.collapse(true);
    var sel = global.getSelection && global.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
      EWE.doc.saveSelection();
    }
  }

  function handleBackspaceAtPageStart(bodyEl) {
    var bodies = Array.prototype.slice.call(global.document.querySelectorAll('#pagesContainer .doc-page-body'));
    var idx = bodies.indexOf(bodyEl);
    if (idx <= 0) return false;
    if (!isCaretAtVeryStartOfBody(bodyEl)) return false;

    var prevBody = bodies[idx - 1];
    var doc = EWE.doc.getCurrent();

    // Remove trailing page-break or section-break marker on previous page if present
    while (prevBody.lastElementChild && prevBody.lastElementChild.classList &&
          (prevBody.lastElementChild.classList.contains('ewe-page-break-marker') ||
           prevBody.lastElementChild.classList.contains('ewe-section-break'))) {
      prevBody.lastElementChild.remove();
    }

    if (isBodyEmpty(bodyEl)) {
      var pageEl = bodyEl.closest('.doc-page');
      // If current empty page had multiple empty blocks, remove only the first empty line first
      var emptyChildren = bodyEl.querySelectorAll('p, div, h1, h2, h3');
      if (emptyChildren.length > 1) {
        return false;
      }
      if (pageEl && pageEl.parentNode) {
        pageEl.parentNode.removeChild(pageEl);
      }
      placeCaretAtEndOfElement(prevBody);
      doc.contentHtml = collectContentHtml();
      syncHeadersAndFooters(0);
      syncZoomBoxSize();
      updateStatusStats();
      EWE.doc.markDirty('Remove Empty Page');
      return true;
    }

    // Current page has content, and user pressed Backspace at its very start:
    // Move caret to end of previous page and let reflow re-pack if there's space
    if (prevBody.lastElementChild && /^(P|DIV|H[1-3])$/.test(prevBody.lastElementChild.tagName)) {
      var lastTxt = (prevBody.lastElementChild.innerText || '').replace(/[\u200B\u00a0\s]/g, '');
      if (lastTxt === '' && !prevBody.lastElementChild.querySelector('img, table, hr, svg')) {
        prevBody.lastElementChild.remove();
      }
    }
    placeCaretAtEndOfElement(prevBody);
    doc.contentHtml = collectContentHtml();
    EWE.doc.markDirty('Merge Page');
    renderDocument(true);
    return true;
  }

  function attachBodyListeners(bodyEl) {
    bodyEl.addEventListener('focus', function () {
      hideHfContextBar();
    });

    bodyEl.addEventListener('compositionstart', function () {
      state.isComposing = true;
    });

    bodyEl.addEventListener('compositionend', function (e) {
      state.isComposing = false;
      if (EWE.formatting && typeof EWE.formatting.onLiveTextCommitted === 'function') {
        EWE.formatting.onLiveTextCommitted(e.data || '');
      }
      EWE.doc.saveSelection();
      EWE.doc.markDirty();
      scheduleReflow();
    });

    bodyEl.addEventListener('beforeinput', function (e) {
      if (e.inputType === 'deleteContentBackward' && !state.isComposing) {
        if (handleBackspaceAtPageStart(bodyEl)) {
          e.preventDefault();
          return;
        }
      }
      if (EWE.avro && EWE.avro.isEnabled() && !state.isComposing && e.inputType === 'insertText' && e.data) {
        if (EWE.avro.handleSoftInputText(e.data)) {
          e.preventDefault();
        }
      }
    });

    bodyEl.addEventListener('keydown', function (e) {
      if (EWE.app && typeof EWE.app.notifyTypingActivity === 'function') {
        EWE.app.notifyTypingActivity();
      }
      if ((e.key === 'Backspace' || e.keyCode === 8) && !state.isComposing) {
        if (EWE.avro && EWE.avro.isEnabled() && EWE.avro.handleKeyDown(e)) {
          return;
        }
        if (handleBackspaceAtPageStart(bodyEl)) {
          e.preventDefault();
          return;
        }
      }
      if (EWE.avro && EWE.avro.isEnabled() && !state.isComposing) {
        if (EWE.avro.handleKeyDown(e)) return;
      }
    });

    bodyEl.addEventListener('input', function (e) {
      if (EWE.app && typeof EWE.app.notifyTypingActivity === 'function') {
        EWE.app.notifyTypingActivity();
      }
      if (state.isComposing || state.isReflowing) return;
      if (e && e.data && EWE.formatting && typeof EWE.formatting.onLiveTextCommitted === 'function') {
        EWE.formatting.onLiveTextCommitted(e.data);
      }
      EWE.doc.saveSelection();
      EWE.doc.markDirty();
      scheduleReflow();
      syncZoomBoxSize();
    });

    bodyEl.addEventListener('keyup', function () {
      EWE.doc.saveSelection();
      if (EWE.formatting && typeof EWE.formatting.refreshToolbarState === 'function') {
        EWE.formatting.refreshToolbarState();
      }
    });

    bodyEl.addEventListener('mouseup', function () {
      EWE.doc.saveSelection();
      if (EWE.formatting && typeof EWE.formatting.refreshToolbarState === 'function') {
        EWE.formatting.refreshToolbarState();
      }
    });

    bodyEl.addEventListener('touchend', function () {
      setTimeout(function () {
        EWE.doc.saveSelection();
        if (EWE.formatting && typeof EWE.formatting.refreshToolbarState === 'function') {
          EWE.formatting.refreshToolbarState();
        }
      }, 60);
    });
  }

  function normalizeBlocksFromHtml(html) {
    var wrapper = global.document.createElement('div');
    wrapper.innerHTML = html || '<p><br></p>';
    var blocks = [];
    Array.prototype.slice.call(wrapper.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        if (node.textContent && node.textContent.trim()) {
          var p = global.document.createElement('p');
          p.textContent = node.textContent;
          blocks.push(p);
        }
      } else if (node.nodeType === 1) {
        blocks.push(node);
      }
    });
    if (blocks.length === 0) {
      var emptyP = global.document.createElement('p');
      emptyP.innerHTML = '<br>';
      blocks.push(emptyP);
    }
    return blocks;
  }

  function collectContentHtml() {
    var bodies = global.document.querySelectorAll('#pagesContainer .doc-page-body');
    if (!bodies.length) {
      return EWE.doc.getCurrent().contentHtml || '<p><br></p>';
    }
    var html = '';
    bodies.forEach(function (b) {
      html += b.innerHTML;
    });
    html = html.replace(/<span[^>]*data-ewe-caret-pin="1"[^>]*><\/span>/gi, '');
    return html || '<p><br></p>';
  }

  function insertCaretPinInDom() {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return false;
    var range = sel.getRangeAt(0);
    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.closest || !el.closest('.doc-page-body')) return false;

    global.document.querySelectorAll('[data-ewe-caret-pin="1"]').forEach(function (old) {
      old.remove();
    });

    var pin = global.document.createElement('span');
    pin.setAttribute('data-ewe-caret-pin', '1');
    try {
      var r = range.cloneRange();
      r.collapse(true);
      r.insertNode(pin);
      return true;
    } catch (e) {
      return false;
    }
  }

  function restoreCaretPinFromDom(container) {
    var pin = container.querySelector('[data-ewe-caret-pin="1"]');
    if (!pin) return false;
    var body = pin.closest('.doc-page-body');
    if (!body) {
      pin.remove();
      return false;
    }
    var targetBlock = pin.closest('p,h1,h2,h3,li,div') || body;
    body.focus();
    var r = global.document.createRange();
    r.setStartBefore(pin);
    r.collapse(true);
    pin.remove();

    var sel = global.getSelection && global.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(r);
      EWE.doc.saveSelection();
    }
    if (targetBlock && typeof targetBlock.scrollIntoView === 'function') {
      targetBlock.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }
    return true;
  }

  function computeAvailableBodyHeight(pageEl, bodyEl, metrics) {
    if (state.mode === 'mobile') {
      return getMobileMaxBodyHeight(metrics);
    }
    var header = pageEl.querySelector('.doc-header-zone');
    var footer = pageEl.querySelector('.doc-footer-zone');
    var gap = pageEl.querySelector('.doc-stamp-gap');
    var topPad = mmToPx(pageEl.dataset.padTopMm !== undefined ? Number(pageEl.dataset.padTopMm) : metrics.topMm);
    var botPad = mmToPx(pageEl.dataset.padBotMm !== undefined ? Number(pageEl.dataset.padBotMm) : metrics.bottomMm);
    var used = topPad + botPad;
    if (header) used += header.offsetHeight + 6;
    if (footer) used += footer.offsetHeight + 6;
    if (gap) used += gap.offsetHeight;
    return Math.max(120, metrics.heightPx - used);
  }

  function renderDocument(preserveCaret) {
    var container = global.document.getElementById('pagesContainer');
    if (!container) return;

    var doc = EWE.doc.getCurrent();
    var metrics = getPageMetrics(doc);
    var hasPin = false;

    if (preserveCaret) {
      hasPin = insertCaretPinInDom();
      if (hasPin) {
        var bodies = global.document.querySelectorAll('#pagesContainer .doc-page-body');
        if (bodies.length) {
          var raw = '';
          bodies.forEach(function (b) { raw += b.innerHTML; });
          doc.contentHtml = raw;
        }
      }
    }

    state.isReflowing = true;
    container.innerHTML = '';

    var blocks = normalizeBlocksFromHtml(doc.contentHtml);
    var currentPageNum = 1;
    var currentPage = buildPageElement(currentPageNum, 1, doc, metrics);
    container.appendChild(currentPage);
    var currentBody = currentPage.querySelector('.doc-page-body');
    var maxH = computeAvailableBodyHeight(currentPage, currentBody, metrics);
    if (state.mode === 'print') currentBody.style.maxHeight = maxH + 'px';

    for (var i = 0; i < blocks.length; i++) {
      var blk = blocks[i];

      if (blk.classList && (blk.classList.contains('ewe-page-break-marker') || blk.classList.contains('ewe-section-break'))) {
        currentBody.appendChild(blk);
        if (i < blocks.length - 1) {
          currentPageNum++;
          currentPage = buildPageElement(currentPageNum, currentPageNum, doc, metrics);
          container.appendChild(currentPage);
          currentBody = currentPage.querySelector('.doc-page-body');
          maxH = computeAvailableBodyHeight(currentPage, currentBody, metrics);
          if (state.mode === 'print') currentBody.style.maxHeight = maxH + 'px';
        }
        continue;
      }

      currentBody.appendChild(blk);

      if (currentBody.scrollHeight > maxH + 4 && currentBody.children.length > 1) {
        var prev = blk.previousElementSibling;
        currentBody.removeChild(blk);

        var movePrevToo = false;
        if (prev && (/^H[1-3]$/.test(prev.tagName) || prev.dataset.keepNext === 'true') && currentBody.children.length > 1) {
          currentBody.removeChild(prev);
          movePrevToo = true;
        }

        currentPageNum++;
        currentPage = buildPageElement(currentPageNum, currentPageNum, doc, metrics);
        container.appendChild(currentPage);
        currentBody = currentPage.querySelector('.doc-page-body');
        maxH = computeAvailableBodyHeight(currentPage, currentBody, metrics);
        if (state.mode === 'print') currentBody.style.maxHeight = maxH + 'px';

        if (movePrevToo) currentBody.appendChild(prev);
        currentBody.appendChild(blk);
      }
    }

    syncHeadersAndFooters(0);
    updateRulers(doc, metrics);
    applyZoomToContainer();
    updateStatusStats();
    if (EWE.layout && typeof EWE.layout.syncUiFromDoc === 'function') {
      EWE.layout.syncUiFromDoc();
    }

    if (hasPin) {
      restoreCaretPinFromDom(container);
    }

    doc.contentHtml = collectContentHtml();
    state.isReflowing = false;
  }

  function scheduleReflow() {
    if (state.isComposing) return;
    clearTimeout(state.reflowTimer);
    state.reflowTimer = setTimeout(function () {
      if (state.isComposing) return;
      var bodies = global.document.querySelectorAll('#pagesContainer .doc-page-body');
      var doc = EWE.doc.getCurrent();
      var metrics = getPageMetrics(doc);
      var needsReflow = false;

      bodies.forEach(function (b, idx) {
        var pg = b.closest('.doc-page');
        var maxH = computeAvailableBodyHeight(pg, b, metrics);
        if (b.scrollHeight > maxH + 4 && b.children.length > 1) needsReflow = true;
        if (idx < bodies.length - 1 && b.scrollHeight < maxH - 48 && bodies[idx + 1].children.length > 0) {
          needsReflow = true;
        }
      });

      if (needsReflow) {
        renderDocument(true);
      } else {
        updateStatusStats();
      }
    }, 120);
  }

  function focusHeaderFooterSlot(zone, pos) {
    var doc = EWE.doc.getCurrent();
    if (zone === 'header') doc.pageSetup.headerEnabled = true;
    else doc.pageSetup.footerEnabled = true;
    renderDocument(false);
    var p = pos || 'left';
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page');
    var targetPg = pages[Math.max(0, (state.activeHfPage || 1) - 1)] || pages[0];
    var el = targetPg && targetPg.querySelector('.doc-hf-slot[data-hf-zone="' + zone + '"][data-hf-pos="' + p + '"]');
    if (el) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showHfContextBar(zone, state.activeHfPage || 1);
    }
  }

  function toggleHeader() {
    var ps = EWE.doc.getCurrent().pageSetup;
    if (ps.headerEnabled) {
      ps.headerEnabled = false;
      hideHfContextBar();
      renderDocument(false);
      var body = global.document.querySelector('.doc-page-body');
      if (body) body.focus();
      EWE.doc.markDirty('Header Off');
    } else {
      focusHeaderFooterSlot('header', 'left');
      EWE.doc.markDirty('Header On');
    }
  }

  function toggleFooter() {
    var ps = EWE.doc.getCurrent().pageSetup;
    if (ps.footerEnabled) {
      ps.footerEnabled = false;
      hideHfContextBar();
      renderDocument(false);
      var body = global.document.querySelector('.doc-page-body');
      if (body) body.focus();
      EWE.doc.markDirty('Footer Off');
    } else {
      focusHeaderFooterSlot('footer', 'left');
      EWE.doc.markDirty('Footer On');
    }
  }

  function focusHeader() {
    toggleHeader();
  }

  function focusFooter() {
    toggleFooter();
  }

  function toggleAndFocusLeftMargin() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    ps.leftMarginEnabled = !ps.leftMarginEnabled;
    if (ps.leftMarginEnabled && state.mode === 'print' && ps.margins.left < 15) {
      ps.margins.left = 25.4;
      EWE.ui.showToast('বাম মার্জিন 25.4mm করা হয়েছে যাতে লেখার জায়গা থাকে');
    }
    renderDocument(false);
    if (ps.leftMarginEnabled) {
      var note = global.document.querySelector('.doc-left-margin-note');
      if (note) note.focus();
    }
    EWE.doc.markDirty('Left Margin Note');
  }

  function toggleAndFocusRightMargin() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    ps.rightMarginEnabled = !ps.rightMarginEnabled;
    if (ps.rightMarginEnabled && state.mode === 'print' && ps.margins.right < 15) {
      ps.margins.right = 25.4;
      EWE.ui.showToast('ডান মার্জিন 25.4mm করা হয়েছে যাতে লেখার জায়গা থাকে');
    }
    renderDocument(false);
    if (ps.rightMarginEnabled) {
      var note = global.document.querySelector('.doc-right-margin-note');
      if (note) note.focus();
    }
    EWE.doc.markDirty('Right Margin Note');
  }

  function showMarginToast(side, mm) {
    var toast = global.document.getElementById('marginToast');
    if (!toast) return;
    var names = { left: 'বাম মার্জিন', right: 'ডান মার্জিন', top: 'উপর মার্জিন', bottom: 'নিচ মার্জিন' };
    toast.textContent = (names[side] || side) + ': ' + mm.toFixed(1) + ' mm (' + (mm / 25.4).toFixed(2) + '")';
    toast.hidden = false;
  }

  function hideMarginToast() {
    var toast = global.document.getElementById('marginToast');
    if (toast) toast.hidden = true;
  }

  function updateRulers(doc, metrics) {
    var topScale = global.document.getElementById('topRulerScale');
    var leftScale = global.document.getElementById('leftRulerScale');
    var leftHandle = global.document.getElementById('rulerLeftHandle');
    var rightHandle = global.document.getElementById('rulerRightHandle');
    var topHandle = global.document.getElementById('rulerTopHandle');
    var bottomHandle = global.document.getElementById('rulerBottomHandle');
    if (!topScale || !leftScale) return;

    var scaleFactor = state.zoom / 100;
    var wPx = Math.round(metrics.widthPx * scaleFactor);
    var hPx = Math.round(metrics.heightPx * scaleFactor);

    topScale.style.width = wPx + 'px';
    topScale.innerHTML = '';
    var unit = (EWE.app && EWE.app.getSettings && EWE.app.getSettings().rulerUnit) || 'cm';
    var stepMm = unit === 'in' ? 25.4 : 10;
    var maxStepsX = Math.floor(metrics.widthMm / stepMm);
    for (var i = 0; i <= maxStepsX; i++) {
      var tick = global.document.createElement('div');
      tick.className = 'ruler-tick';
      tick.style.left = Math.round(mmToPx(i * stepMm) * scaleFactor) + 'px';
      tick.textContent = String(i);
      topScale.appendChild(tick);
    }

    leftScale.style.height = hPx + 'px';
    leftScale.innerHTML = '';
    var maxStepsY = Math.floor(metrics.heightMm / stepMm);
    for (var j = 0; j <= maxStepsY; j++) {
      var tickV = global.document.createElement('div');
      tickV.className = 'ruler-tick-v';
      tickV.style.top = Math.round(mmToPx(j * stepMm) * scaleFactor) + 'px';
      tickV.textContent = String(j);
      leftScale.appendChild(tickV);
    }

    if (leftHandle) leftHandle.style.left = Math.max(8, Math.round(mmToPx(metrics.leftMm) * scaleFactor)) + 'px';
    if (rightHandle) rightHandle.style.left = Math.min(wPx - 8, Math.round((metrics.widthPx - mmToPx(metrics.rightMm)) * scaleFactor)) + 'px';
    if (topHandle) topHandle.style.top = Math.max(8, Math.round(mmToPx(metrics.topMm) * scaleFactor)) + 'px';
    if (bottomHandle) bottomHandle.style.top = Math.min(hPx - 8, Math.round((metrics.heightPx - mmToPx(metrics.bottomMm)) * scaleFactor)) + 'px';
  }

  function initRulerDragHandles() {
    var handles = global.document.querySelectorAll('.margin-handle');
    handles.forEach(function (handle) {
      handle.addEventListener('pointerdown', function (e) {
        if (state.mode !== 'print') return;
        e.preventDefault();
        var marginKey = handle.dataset.margin;
        var doc = EWE.doc.getCurrent();
        var startX = e.clientX;
        var startY = e.clientY;
        var startVal = Number(doc.pageSetup.margins[marginKey] || 0);
        var scaleFactor = state.zoom / 100;
        showMarginToast(marginKey, startVal);

        function onMove(ev) {
          var dxMm = pxToMm((ev.clientX - startX) / scaleFactor);
          var dyMm = pxToMm((ev.clientY - startY) / scaleFactor);
          var next = startVal;
          if (marginKey === 'left') next = Math.max(0, Math.min(90, startVal + dxMm));
          if (marginKey === 'right') next = Math.max(0, Math.min(90, startVal - dxMm));
          if (marginKey === 'top') next = Math.max(0, Math.min(90, startVal + dyMm));
          if (marginKey === 'bottom') next = Math.max(0, Math.min(90, startVal - dyMm));

          next = Math.round(next * 2) / 2;
          doc.pageSetup.margins[marginKey] = next;
          showMarginToast(marginKey, next);
          updateRulers(doc, getPageMetrics(doc));
        }

        function onUp() {
          global.removeEventListener('pointermove', onMove);
          global.removeEventListener('pointerup', onUp);
          global.removeEventListener('pointercancel', onUp);
          hideMarginToast();
          EWE.doc.markDirty('Margin Drag');
          renderDocument(false);
        }

        global.addEventListener('pointermove', onMove);
        global.addEventListener('pointerup', onUp);
        global.addEventListener('pointercancel', onUp);
      });
    });
  }

  function syncZoomBoxSize() {
    var container = global.document.getElementById('pagesContainer');
    var zoomBox = global.document.getElementById('pageZoomBox');
    var vp = global.document.getElementById('editorViewport');
    if (!container || !zoomBox) return;

    var scale = state.zoom / 100;
    if (state.mode === 'mobile' && state.zoom <= 100) {
      zoomBox.style.width = '';
      zoomBox.style.height = '';
      if (vp) {
        vp.classList.remove('fit-no-pan');
        vp.classList.add('fit-no-hpan');
      }
      return;
    }

    var w = container.offsetWidth || container.scrollWidth;
    var h = container.offsetHeight || container.scrollHeight;
    if (w > 0 && h > 0) {
      var scaledW = Math.ceil(w * scale);
      var scaledH = Math.ceil(h * scale);
      zoomBox.style.width = scaledW + 'px';
      zoomBox.style.height = scaledH + 'px';
      if (vp) {
        var fitsW = scaledW <= (vp.clientWidth - 4);
        var fitsH = scaledH <= (vp.clientHeight - 4);
        if (state.mode === 'print' && fitsW && fitsH) {
          vp.classList.add('fit-no-pan');
          vp.classList.remove('fit-no-hpan');
        } else {
          vp.classList.remove('fit-no-pan');
          vp.classList.toggle('fit-no-hpan', fitsW);
        }
      }
    }
  }

  function applyZoomToContainer() {
    var container = global.document.getElementById('pagesContainer');
    var label = global.document.getElementById('zoomPercentLabel');
    var statusZ = global.document.getElementById('statusZoom');
    if (container) {
      if (state.mode === 'mobile' && state.zoom <= 100) {
        state.zoom = 100;
        container.style.transform = 'none';
      } else {
        container.style.transform = 'scale(' + (state.zoom / 100) + ')';
      }
      syncZoomBoxSize();
    }
    if (label) label.textContent = state.zoom + '%';
    if (statusZ) statusZ.textContent = state.zoom + '%';
  }

  function setZoom(percent) {
    var minZoom = state.mode === 'mobile' ? 100 : 45;
    var nextZoom = Math.max(minZoom, Math.min(260, Math.round(percent)));
    var vp = global.document.getElementById('editorViewport');

    var prevW = vp ? vp.scrollWidth : 0;
    var prevH = vp ? vp.scrollHeight : 0;
    var ratioX = (vp && prevW > 0) ? (vp.scrollLeft + vp.clientWidth / 2) / prevW : 0.5;
    var ratioY = (vp && prevH > 0) ? (vp.scrollTop + vp.clientHeight / 2) / prevH : 0;

    state.zoom = nextZoom;
    applyZoomToContainer();
    if (state.mode === 'print') {
      var doc = EWE.doc.getCurrent();
      updateRulers(doc, getPageMetrics(doc));
    }

    if (vp && prevW > 0 && vp.scrollWidth !== prevW) {
      vp.scrollLeft = Math.max(0, ratioX * vp.scrollWidth - vp.clientWidth / 2);
      vp.scrollTop = Math.max(0, ratioY * vp.scrollHeight - vp.clientHeight / 2);
    }
  }

  function fitZoom() {
    if (state.mode === 'mobile') {
      setZoom(100);
      return;
    }
    var vp = global.document.getElementById('editorViewport');
    if (!vp) return;
    var doc = EWE.doc.getCurrent();
    var metrics = getPageMetrics(doc);
    var avail = Math.max(240, vp.clientWidth - 20);
    var pct = Math.floor((avail / metrics.widthPx) * 100);
    setZoom(Math.max(45, Math.min(130, pct)));
  }

  function setMode(mode) {
    state.mode = mode === 'print' ? 'print' : 'mobile';
    global.document.body.setAttribute('data-editor-mode', state.mode);
    var btnToggle = global.document.getElementById('btnToggleDualView');
    var btnM = global.document.getElementById('btnViewMobile');
    var btnP = global.document.getElementById('btnViewPrint');

    if (btnToggle) {
      btnToggle.textContent = state.mode === 'print' ? '📄 Print' : '📱 Mobile';
      btnToggle.classList.toggle('active', state.mode === 'mobile');
    }
    if (btnM) btnM.classList.toggle('active', state.mode === 'mobile');
    if (btnP) btnP.classList.toggle('active', state.mode === 'print');

    EWE.doc.syncFromDom();
    if (state.mode === 'print') fitZoom();
    else setZoom(100);
    renderDocument(false);
  }

  function initPinchZoom() {
    var vp = global.document.getElementById('editorViewport');
    if (!vp) return;
    var isPinching = false;
    var startDist = 0;
    var startZoom = 100;

    vp.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        isPinching = true;
        startDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        startZoom = state.zoom;
      }
    }, { passive: false });

    vp.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        var dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (!isPinching || startDist <= 0) {
          isPinching = true;
          startDist = dist;
          startZoom = state.zoom;
          return;
        }
        setZoom(startZoom * (dist / startDist));
      }
    }, { passive: false });

    vp.addEventListener('touchend', function (e) {
      if (e.touches.length < 2) {
        isPinching = false;
        startDist = 0;
      }
    }, { passive: true });
    vp.addEventListener('touchcancel', function () {
      isPinching = false;
      startDist = 0;
    }, { passive: true });
  }

  function syncSelectionQuickBar() {
    var qBar = global.document.getElementById('selectionQuickBar');
    if (!qBar) return;
    var sel = global.getSelection && global.getSelection();
    var hasRange = sel && sel.rangeCount > 0 && !sel.isCollapsed && sel.toString().length > 0;
    var node = hasRange ? sel.anchorNode : null;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    var inEditor = !!(el && el.closest && el.closest('.doc-page-body, .doc-hf-slot, .doc-left-margin-note, .doc-right-margin-note'));

    if (!hasRange || !inEditor) {
      state.quickBarDismissed = false;
      qBar.hidden = true;
      return;
    }
    if (!state.quickBarDismissed) {
      qBar.hidden = false;
    }
  }

  function initGlobalSelectionAndHfBar() {
    global.document.addEventListener('selectionchange', function () {
      if (global.document.body.getAttribute('data-view') !== 'editor') return;
      EWE.doc.saveSelection();
      syncSelectionQuickBar();
      if (EWE.formatting && typeof EWE.formatting.refreshToolbarState === 'function') {
        EWE.formatting.refreshToolbarState();
      }
    });

    var sqClose = global.document.getElementById('sqClose');
    if (sqClose) {
      sqClose.addEventListener('click', function () {
        state.quickBarDismissed = true;
        var qBar = global.document.getElementById('selectionQuickBar');
        if (qBar) qBar.hidden = true;
      });
    }

    var container = global.document.getElementById('pagesContainer');
    if (container && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(syncZoomBoxSize).observe(container);
    }

    var hfBar = global.document.getElementById('contextHfBar');
    if (hfBar) {
      hfBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-hf-focus]');
        if (btn) {
          focusHeaderFooterSlot(state.activeHfZone || 'header', btn.dataset.hfFocus);
        }
      });
    }
    var doneBtn = global.document.getElementById('btnHfDone');
    if (doneBtn) {
      doneBtn.addEventListener('click', function () {
        hideHfContextBar();
        var body = global.document.querySelector('.doc-page-body');
        if (body) body.focus();
      });
    }
  }

  function updateStatusStats() {
    var stats = EWE.doc.getStats();
    var pEl = global.document.getElementById('statusPageInfo');
    var wEl = global.document.getElementById('statusWordCount');
    if (pEl) pEl.textContent = 'Page 1 of ' + stats.pages;
    if (wEl) wEl.textContent = 'Words: ' + stats.words + ' | Chars: ' + stats.chars;
  }

  function setPanLock(locked) {
    state.panLocked = !!locked;
    var vp = global.document.getElementById('editorViewport');
    if (vp) vp.classList.toggle('pan-locked', state.panLocked);
    var btn = global.document.getElementById('btnTogglePanLock');
    if (btn) btn.classList.toggle('active', state.panLocked);
  }

  function init() {
    initRulerDragHandles();
    initPinchZoom();
    initGlobalSelectionAndHfBar();
  }

  EWE.pagination = {
    init: init,
    mmToPx: mmToPx,
    pxToMm: pxToMm,
    getPageMetrics: getPageMetrics,
    formatPageNumber: formatPageNumber,
    collectContentHtml: collectContentHtml,
    renderDocument: renderDocument,
    scheduleReflow: scheduleReflow,
    focusHeader: focusHeader,
    focusFooter: focusFooter,
    toggleHeader: toggleHeader,
    toggleFooter: toggleFooter,
    focusHeaderFooterSlot: focusHeaderFooterSlot,
    toggleAndFocusLeftMargin: toggleAndFocusLeftMargin,
    toggleAndFocusRightMargin: toggleAndFocusRightMargin,
    setMode: setMode,
    getMode: function () { return state.mode; },
    setZoom: setZoom,
    getZoom: function () { return state.zoom; },
    fitZoom: fitZoom,
    syncZoomBoxSize: syncZoomBoxSize,
    setPanLock: setPanLock,
    updateStatusStats: updateStatusStats,
    syncHeadersAndFooters: syncHeadersAndFooters
  };
})(window);
