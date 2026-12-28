/* ==========================================================================
   EASY WORD EDITOR - Auto Multi-Page Pagination, Dual View, Rulers & Zoom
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
    panLocked: false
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
    var leftTotalMm = Number(m.left || 0) + Number(m.gutter || 0);
    if (ps.court && ps.court.enabled && ps.court.leftNoteMarginMm > 0) {
      leftTotalMm = Math.max(leftTotalMm, Number(ps.court.leftNoteMarginMm) + 8);
    }

    return {
      widthMm: wMm,
      heightMm: hMm,
      widthPx: mmToPx(wMm),
      heightPx: mmToPx(hMm),
      topMm: Number(m.top || 0),
      bottomMm: Number(m.bottom || 0),
      leftMm: leftTotalMm,
      rightMm: Number(m.right || 0),
      stampGapMm: (ps.court && ps.court.enabled) ? Number(ps.court.stampGapMm || 0) : 0
    };
  }

  function formatPageNumber(fmt, pageIdx, totalPages) {
    if (fmt === 'none') return '';
    if (fmt === '1') return String(pageIdx);
    if (fmt === 'bn-x-of-n') {
      var bnCur = EWE.avro ? EWE.avro.toBanglaDigits(pageIdx) : pageIdx;
      var bnTot = EWE.avro ? EWE.avro.toBanglaDigits(totalPages) : totalPages;
      return 'পৃষ্ঠা ' + bnCur + ' / ' + bnTot;
    }
    if (fmt === 'roman') {
      var romans = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
      return romans[pageIdx] || String(pageIdx);
    }
    return 'Page ' + pageIdx + ' of ' + totalPages;
  }

  function applyBodyStyleToElement(bodyEl, doc) {
    var ps = doc.pageSetup;
    bodyEl.style.fontFamily = doc.defaultFont || "'Kalpurush', sans-serif";
    bodyEl.style.fontSize = (doc.defaultFontSizePt || 14) + 'pt';
    bodyEl.style.lineHeight = '1.45';
    bodyEl.classList.remove('cols-2', 'cols-3', 'cols-divider');
    if (ps.columns && ps.columns.count > 1) {
      bodyEl.classList.add('cols-' + ps.columns.count);
      bodyEl.style.columnGap = (ps.columns.gapMm || 8) + 'mm';
      if (ps.columns.divider) bodyEl.classList.add('cols-divider');
    } else {
      bodyEl.style.columnGap = '';
    }
  }

  function buildPageElement(pageNumber, totalPages, doc, metrics) {
    var ps = doc.pageSetup;
    var page = global.document.createElement('div');
    page.className = 'doc-page';
    page.dataset.pageIndex = String(pageNumber);
    page.style.background = ps.pageColor || '#ffffff';

    if (state.mode === 'print') {
      page.style.width = metrics.widthPx + 'px';
      page.style.minHeight = metrics.heightPx + 'px';
      page.style.height = metrics.heightPx + 'px';
      page.style.paddingTop = metrics.topMm + 'mm';
      page.style.paddingBottom = metrics.bottomMm + 'mm';
      page.style.paddingLeft = metrics.leftMm + 'mm';
      page.style.paddingRight = metrics.rightMm + 'mm';
      page.style.display = 'flex';
      page.style.flexDirection = 'column';
    } else {
      page.classList.add('mobile-reflow-page');
    }

    // Page Border
    if (ps.pageBorder && ps.pageBorder.enabled) {
      var borderDiv = global.document.createElement('div');
      borderDiv.className = 'doc-page-border-frame';
      borderDiv.style.border = (ps.pageBorder.widthPx || 1) + 'px ' + (ps.pageBorder.style || 'solid') + ' ' + (ps.pageBorder.color || '#111827');
      page.appendChild(borderDiv);
    }

    // Watermark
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

    // Margin Guide Box (auto-hides during typing or Focus Mode)
    if (state.mode === 'print') {
      var guide = global.document.createElement('div');
      guide.className = 'margin-guide-box';
      guide.style.top = metrics.topMm + 'mm';
      guide.style.bottom = metrics.bottomMm + 'mm';
      guide.style.left = metrics.leftMm + 'mm';
      guide.style.right = metrics.rightMm + 'mm';
      page.appendChild(guide);
    }

    // Court Left Note Margin (Print Mode, First Page or all pages)
    if (state.mode === 'print' && ps.court && ps.court.enabled && ps.court.leftNoteMarginMm > 0) {
      var noteEl = global.document.createElement('div');
      noteEl.className = 'doc-court-left-note';
      noteEl.style.width = ps.court.leftNoteMarginMm + 'mm';
      noteEl.style.top = metrics.topMm + 'mm';
      noteEl.style.bottom = metrics.bottomMm + 'mm';
      noteEl.contentEditable = doc.locked ? 'false' : 'true';
      noteEl.innerText = ps.court.leftNoteText || '';
      noteEl.addEventListener('input', function () {
        doc.pageSetup.court.leftNoteText = noteEl.innerText;
        EWE.doc.markDirty();
      });
      page.appendChild(noteEl);
    }

    // Synced Header Zone
    if (ps.headerText || state.mode === 'print') {
      var header = global.document.createElement('div');
      header.className = 'doc-header-zone';
      header.contentEditable = doc.locked ? 'false' : 'true';
      header.textContent = ps.headerText || '';
      if (!ps.headerText) header.style.display = 'none';
      header.addEventListener('input', function () {
        doc.pageSetup.headerText = header.textContent;
        syncHeadersAndFooters(pageNumber);
        EWE.doc.markDirty();
      });
      page.appendChild(header);
    }

    // Court Stamp Gap on Page 1
    if (state.mode === 'print' && pageNumber === 1 && metrics.stampGapMm > 0) {
      var gap = global.document.createElement('div');
      gap.className = 'doc-court-stamp-gap';
      gap.style.height = metrics.stampGapMm + 'mm';
      gap.textContent = 'স্ট্যাম্পের জন্য ফাঁকা স্থান (' + metrics.stampGapMm + ' mm)';
      page.appendChild(gap);
    }

    // Page Lock Indicator
    var isPageLocked = doc.locked || (Array.isArray(doc.lockedPages) && doc.lockedPages.indexOf(pageNumber) !== -1);
    if (isPageLocked) {
      var lockBadge = global.document.createElement('div');
      lockBadge.className = 'page-lock-badge';
      lockBadge.textContent = doc.locked ? '🔒 Read-Only' : '🛡️ Page Locked';
      page.appendChild(lockBadge);
    }

    // Main Editable Body
    var bodyEl = global.document.createElement('div');
    bodyEl.className = 'doc-page-body';
    if (isPageLocked) bodyEl.classList.add('page-locked');
    bodyEl.contentEditable = isPageLocked ? 'false' : 'true';
    bodyEl.setAttribute('spellcheck', 'true');
    bodyEl.style.flex = '1';
    applyBodyStyleToElement(bodyEl, doc);

    attachBodyListeners(bodyEl);
    page.appendChild(bodyEl);

    // Synced Footer Zone + Page Number
    var footer = global.document.createElement('div');
    footer.className = 'doc-footer-zone';
    var fText = global.document.createElement('span');
    fText.className = 'doc-footer-text';
    fText.contentEditable = doc.locked ? 'false' : 'true';
    fText.textContent = ps.footerText || '';
    fText.addEventListener('input', function () {
      doc.pageSetup.footerText = fText.textContent;
      syncHeadersAndFooters(pageNumber);
      EWE.doc.markDirty();
    });
    var pNum = global.document.createElement('span');
    pNum.className = 'doc-page-number';
    pNum.textContent = formatPageNumber(ps.pageNumberFormat || 'page-x-of-n', pageNumber, totalPages);
    footer.appendChild(fText);
    footer.appendChild(pNum);
    if (!ps.footerText && ps.pageNumberFormat === 'none') {
      footer.style.display = 'none';
    }
    page.appendChild(footer);

    return page;
  }

  function syncHeadersAndFooters(sourcePageIdx) {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page');
    var total = pages.length || 1;
    pages.forEach(function (pg, i) {
      var idx = i + 1;
      if (idx !== sourcePageIdx) {
        var h = pg.querySelector('.doc-header-zone');
        if (h) h.textContent = ps.headerText || '';
        var ft = pg.querySelector('.doc-footer-text');
        if (ft) ft.textContent = ps.footerText || '';
      }
      var pn = pg.querySelector('.doc-page-number');
      if (pn) pn.textContent = formatPageNumber(ps.pageNumberFormat || 'page-x-of-n', idx, total);
    });
  }

  function attachBodyListeners(bodyEl) {
    bodyEl.addEventListener('compositionstart', function () {
      state.isComposing = true;
    });

    bodyEl.addEventListener('compositionend', function () {
      state.isComposing = false;
      EWE.doc.saveSelection();
      EWE.doc.markDirty();
      scheduleReflow();
    });

    bodyEl.addEventListener('beforeinput', function (e) {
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
      if (EWE.avro && EWE.avro.isEnabled() && !state.isComposing) {
        if (EWE.avro.handleKeyDown(e)) {
          return;
        }
      }
    });

    bodyEl.addEventListener('input', function () {
      if (EWE.app && typeof EWE.app.notifyTypingActivity === 'function') {
        EWE.app.notifyTypingActivity();
      }
      if (state.isComposing || state.isReflowing) return;
      EWE.doc.saveSelection();
      EWE.doc.markDirty();
      scheduleReflow();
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
    return html || '<p><br></p>';
  }

  function computeAvailableBodyHeight(pageEl, bodyEl, metrics) {
    var header = pageEl.querySelector('.doc-header-zone');
    var footer = pageEl.querySelector('.doc-footer-zone');
    var gap = pageEl.querySelector('.doc-court-stamp-gap');
    var topPad = mmToPx(metrics.topMm);
    var botPad = mmToPx(metrics.bottomMm);
    var used = topPad + botPad;
    if (header && header.style.display !== 'none') used += header.offsetHeight + 8;
    if (footer && footer.style.display !== 'none') used += footer.offsetHeight + 8;
    if (gap) used += gap.offsetHeight;
    return Math.max(140, metrics.heightPx - used);
  }

  function renderDocument(preserveCaret) {
    var container = global.document.getElementById('pagesContainer');
    if (!container) return;

    var doc = EWE.doc.getCurrent();
    var metrics = getPageMetrics(doc);
    var activePageIdx = 0;
    var caretBookmark = null;

    if (preserveCaret) {
      var sel = global.getSelection && global.getSelection();
      if (sel && sel.rangeCount > 0 && sel.anchorNode) {
        var pg = sel.anchorNode.nodeType === 1
          ? sel.anchorNode.closest('.doc-page')
          : (sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('.doc-page'));
        if (pg) activePageIdx = Number(pg.dataset.pageIndex || 1) - 1;
        caretBookmark = { offset: sel.anchorOffset, text: (sel.anchorNode.textContent || '').slice(0, 24) };
      }
    }

    state.isReflowing = true;
    container.innerHTML = '';

    if (state.mode === 'mobile') {
      var mobilePage = buildPageElement(1, 1, doc, metrics);
      var mobileBody = mobilePage.querySelector('.doc-page-body');
      mobileBody.innerHTML = doc.contentHtml || '<p><br></p>';
      container.appendChild(mobilePage);
      state.isReflowing = false;
      updateRulers(doc, metrics);
      updateStatusStats();
      return;
    }

    // Print Layout Mode: Auto Multi-Page Pagination
    var blocks = normalizeBlocksFromHtml(doc.contentHtml);
    var currentPageNum = 1;
    var currentPage = buildPageElement(currentPageNum, 1, doc, metrics);
    container.appendChild(currentPage);
    var currentBody = currentPage.querySelector('.doc-page-body');
    var maxH = computeAvailableBodyHeight(currentPage, currentBody, metrics);

    for (var i = 0; i < blocks.length; i++) {
      var blk = blocks[i];

      // Explicit Manual Page Break or Section Break
      if (blk.classList && (blk.classList.contains('ewe-page-break-marker') || blk.classList.contains('ewe-section-break'))) {
        currentBody.appendChild(blk);
        if (i < blocks.length - 1) {
          currentPageNum++;
          currentPage = buildPageElement(currentPageNum, currentPageNum, doc, metrics);
          container.appendChild(currentPage);
          currentBody = currentPage.querySelector('.doc-page-body');
          maxH = computeAvailableBodyHeight(currentPage, currentBody, metrics);
        }
        continue;
      }

      currentBody.appendChild(blk);

      // Check overflow (and only move if there is already at least one other block on this page)
      if (currentBody.scrollHeight > maxH && currentBody.children.length > 1) {
        // Keep-with-next protection for headings (h1, h2, h3)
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

        if (movePrevToo) currentBody.appendChild(prev);
        currentBody.appendChild(blk);
      }
    }

    syncHeadersAndFooters(0);
    updateRulers(doc, metrics);
    applyZoomToContainer();
    updateStatusStats();

    if (preserveCaret && caretBookmark) {
      try {
        var targetPage = container.querySelectorAll('.doc-page-body')[activePageIdx] || container.querySelector('.doc-page-body');
        if (targetPage && caretBookmark.text) {
          var walker = global.document.createTreeWalker(targetPage, NodeFilter.SHOW_TEXT, null, false);
          var n;
          while ((n = walker.nextNode())) {
            if ((n.textContent || '').indexOf(caretBookmark.text) !== -1) {
              var r = global.document.createRange();
              var off = Math.min(caretBookmark.offset, n.textContent.length);
              r.setStart(n, off);
              r.collapse(true);
              var s = global.getSelection();
              s.removeAllRanges();
              s.addRange(r);
              break;
            }
          }
        }
      } catch (e) {
        // Ignore caret restore fallback error
      }
    }

    state.isReflowing = false;
  }

  function scheduleReflow() {
    if (state.mode !== 'print') {
      updateStatusStats();
      return;
    }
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
        if (b.scrollHeight > maxH + 4) needsReflow = true;
        if (idx < bodies.length - 1 && b.scrollHeight < maxH - 48 && bodies[idx + 1].children.length > 0) {
          needsReflow = true;
        }
      });

      if (needsReflow) {
        EWE.doc.syncFromDom();
        renderDocument(true);
      } else {
        updateStatusStats();
      }
    }, 240);
  }

  /* ========================================================================
     Rulers & Draggable Margin Handles
     ======================================================================== */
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
    var unit = (EWE.app && EWE.app.settings && EWE.app.settings.rulerUnit) || 'cm';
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

    if (leftHandle) leftHandle.style.left = Math.round(mmToPx(metrics.leftMm) * scaleFactor) + 'px';
    if (rightHandle) rightHandle.style.left = Math.round((metrics.widthPx - mmToPx(metrics.rightMm)) * scaleFactor) + 'px';
    if (topHandle) topHandle.style.top = Math.round(mmToPx(metrics.topMm) * scaleFactor) + 'px';
    if (bottomHandle) bottomHandle.style.top = Math.round((metrics.heightPx - mmToPx(metrics.bottomMm)) * scaleFactor) + 'px';
  }

  function initRulerDragHandles() {
    var handles = global.document.querySelectorAll('.margin-handle');
    handles.forEach(function (handle) {
      handle.addEventListener('pointerdown', function (e) {
        if (state.mode !== 'print') return;
        e.preventDefault();
        var marginKey = handle.dataset.margin;
        var doc = EWE.doc.getCurrent();
        var metrics = getPageMetrics(doc);
        var startX = e.clientX;
        var startY = e.clientY;
        var startVal = doc.pageSetup.margins[marginKey];
        var scaleFactor = state.zoom / 100;

        function onMove(ev) {
          var dxMm = pxToMm((ev.clientX - startX) / scaleFactor);
          var dyMm = pxToMm((ev.clientY - startY) / scaleFactor);
          var next = startVal;
          if (marginKey === 'left') next = Math.max(5, Math.min(80, startVal + dxMm));
          if (marginKey === 'right') next = Math.max(5, Math.min(80, startVal - dxMm));
          if (marginKey === 'top') next = Math.max(5, Math.min(80, startVal + dyMm));
          if (marginKey === 'bottom') next = Math.max(5, Math.min(80, startVal - dyMm));
          doc.pageSetup.margins[marginKey] = Number(next.toFixed(1));
          updateRulers(doc, getPageMetrics(doc));
        }

        function onUp() {
          global.removeEventListener('pointermove', onMove);
          global.removeEventListener('pointerup', onUp);
          EWE.doc.markDirty('Margin Drag');
          renderDocument(false);
        }

        global.addEventListener('pointermove', onMove);
        global.addEventListener('pointerup', onUp);
      });
    });
  }

  /* ========================================================================
     Zoom, Pinch-to-Zoom & Dual Mode Switch
     ======================================================================== */
  function applyZoomToContainer() {
    var container = global.document.getElementById('pagesContainer');
    var label = global.document.getElementById('zoomPercentLabel');
    var statusZ = global.document.getElementById('statusZoom');
    if (container) {
      if (state.mode === 'print') {
        container.style.transform = 'scale(' + (state.zoom / 100) + ')';
      } else {
        container.style.transform = 'none';
      }
    }
    if (label) label.textContent = state.zoom + '%';
    if (statusZ) statusZ.textContent = state.zoom + '%';
  }

  function setZoom(percent) {
    state.zoom = Math.max(50, Math.min(250, Math.round(percent)));
    applyZoomToContainer();
    if (state.mode === 'print') {
      var doc = EWE.doc.getCurrent();
      updateRulers(doc, getPageMetrics(doc));
    }
  }

  function fitZoom() {
    var vp = global.document.getElementById('editorViewport');
    if (!vp) return;
    var doc = EWE.doc.getCurrent();
    var metrics = getPageMetrics(doc);
    var avail = Math.max(240, vp.clientWidth - 28);
    var pct = Math.floor((avail / metrics.widthPx) * 100);
    setZoom(Math.max(50, Math.min(130, pct)));
  }

  function setMode(mode) {
    state.mode = mode === 'print' ? 'print' : 'mobile';
    global.document.body.setAttribute('data-editor-mode', state.mode);
    var btnToggle = global.document.getElementById('btnToggleDualView');
    var btnM = global.document.getElementById('btnViewMobile');
    var btnP = global.document.getElementById('btnViewPrint');
    var stMode = global.document.getElementById('statusViewMode');

    if (btnToggle) btnToggle.textContent = state.mode === 'print' ? '📄 Print' : '📱 Mobile';
    if (btnM) btnM.classList.toggle('active', state.mode === 'mobile');
    if (btnP) btnP.classList.toggle('active', state.mode === 'print');
    if (stMode) stMode.textContent = state.mode === 'print' ? 'Print Layout' : 'Mobile View';

    EWE.doc.syncFromDom();
    if (state.mode === 'print') {
      fitZoom();
    } else {
      setZoom(100);
    }
    renderDocument(false);
  }

  function initPinchZoom() {
    var vp = global.document.getElementById('editorViewport');
    if (!vp) return;
    var startDist = 0;
    var startZoom = 100;

    vp.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2 && state.mode === 'print') {
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        startDist = Math.hypot(dx, dy);
        startZoom = state.zoom;
      }
    }, { passive: true });

    vp.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && startDist > 0 && state.mode === 'print') {
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        var dist = Math.hypot(dx, dy);
        setZoom(startZoom * (dist / startDist));
      }
    }, { passive: true });

    vp.addEventListener('touchend', function () {
      startDist = 0;
    }, { passive: true });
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
  }

  EWE.pagination = {
    init: init,
    mmToPx: mmToPx,
    pxToMm: pxToMm,
    getPageMetrics: getPageMetrics,
    collectContentHtml: collectContentHtml,
    renderDocument: renderDocument,
    scheduleReflow: scheduleReflow,
    setMode: setMode,
    getMode: function () { return state.mode; },
    setZoom: setZoom,
    getZoom: function () { return state.zoom; },
    fitZoom: fitZoom,
    setPanLock: setPanLock,
    updateStatusStats: updateStatusStats,
    syncHeadersAndFooters: syncHeadersAndFooters
  };
})(window);
