/* ==========================================================================
   EASY WORD EDITOR - PDF Edit & Smart Auto-Color Erase Studio
   Features: Zoom In/Out/Fit/Pinch + Full 4-Way Pan/Scroll,
   Auto Page-Color Sampling Eraser, Drag Move & Corner Resize Handle,
   Ink & Paper Eyedroppers, Exact Style Match & High-DPI Bangla Export
   Shared Namespace: window.EWE.pdfEditor
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    pdfBytes: null,
    pdfDocProxy: null,
    fileName: 'edited.pdf',
    currentPage: 1,
    totalPages: 0,
    renderScale: 2.0,
    viewZoom: 100,
    tool: 'select', // 'select' | 'pan' | 'replace' | 'whiteout' | 'text' | 'check' | 'sign' | 'pick-paper' | 'pick-ink'
    overlaysByPage: {},
    dragging: false,
    dragMode: null, // 'move' | 'resize' | 'whiteout-draw' | 'pan-scroll'
    dragStart: null,
    dragEnd: null,
    selectedItemIdx: -1,
    dragOffset: null,
    resizeStart: null,
    panStart: null,
    activeWhiteoutPreviewColor: '#ffffff'
  };

  function ensureWorker() {
    if (global.pdfjsLib && global.pdfjsLib.GlobalWorkerOptions) {
      global.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
    }
  }

  function getPageOverlays(pageNum) {
    if (!state.overlaysByPage[pageNum]) state.overlaysByPage[pageNum] = [];
    return state.overlaysByPage[pageNum];
  }

  function updatePageIndicator() {
    var el = global.document.getElementById('pdfPageIndicator');
    if (el) el.textContent = state.currentPage + ' / ' + state.totalPages;
  }

  function applyPdfZoom() {
    var stage = global.document.getElementById('pdfStageWrap');
    var bg = global.document.getElementById('pdfBgCanvas');
    var ov = global.document.getElementById('pdfOverlayCanvas');
    var lbl = global.document.getElementById('pdfZoomLabel');
    var area = global.document.getElementById('pdfEditorCanvasArea');

    var prevW = stage ? stage.offsetWidth : 0;
    var prevH = stage ? stage.offsetHeight : 0;
    var ratioX = (area && prevW > 0) ? (area.scrollLeft + area.clientWidth / 2) / Math.max(1, area.scrollWidth) : 0.5;
    var ratioY = (area && prevH > 0) ? (area.scrollTop + area.clientHeight / 2) / Math.max(1, area.scrollHeight) : 0;

    if (stage && bg && bg.width > 0) {
      var w = Math.round((bg.width / state.renderScale) * (state.viewZoom / 100));
      var h = Math.round((bg.height / state.renderScale) * (state.viewZoom / 100));
      stage.style.width = w + 'px';
      stage.style.height = h + 'px';
      bg.style.width = '100%';
      bg.style.height = '100%';
      if (ov) {
        ov.style.width = '100%';
        ov.style.height = '100%';
      }
      if (area && prevW > 0 && prevW !== w) {
        area.scrollLeft = Math.max(0, ratioX * area.scrollWidth - area.clientWidth / 2);
        area.scrollTop = Math.max(0, ratioY * area.scrollHeight - area.clientHeight / 2);
      }
    }
    if (lbl) lbl.textContent = state.viewZoom + '%';
  }

  function fitPdfZoom() {
    var area = global.document.getElementById('pdfEditorCanvasArea');
    var bg = global.document.getElementById('pdfBgCanvas');
    if (!area || !bg || !bg.width) return;
    var baseW = bg.width / state.renderScale;
    var avail = Math.max(220, area.clientWidth - 28);
    state.viewZoom = Math.max(40, Math.min(250, Math.floor((avail / baseW) * 100)));
    applyPdfZoom();
  }

  function setPdfTool(toolName) {
    state.tool = toolName;
    global.document.querySelectorAll('.pdf-tool-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.pdftool === toolName);
    });
    var paperBtn = global.document.getElementById('btnPdfPickPaper');
    var inkBtn = global.document.getElementById('btnPdfPickInk');
    if (paperBtn) paperBtn.classList.toggle('active', toolName === 'pick-paper');
    if (inkBtn) inkBtn.classList.toggle('active', toolName === 'pick-ink');

    var ov = global.document.getElementById('pdfOverlayCanvas');
    if (ov) {
      ov.style.cursor = toolName === 'pan' ? 'grab' : (toolName === 'select' ? 'default' : 'crosshair');
    }
  }

  function measureTextBox(item, ctx) {
    var sz = Number(item.fontSize) || 16;
    var fam = item.fontFamily || 'Kalpurush, Noto Sans Bengali, sans-serif';
    var styleStr = (item.italic ? 'italic ' : '') + (item.bold ? 'bold ' : '') + sz + 'px ' + fam;
    ctx.save();
    ctx.font = styleStr;
    var lines = String(item.text || 'Text').split('\n');
    var maxW = 40;
    lines.forEach(function (ln) {
      var m = ctx.measureText(ln || ' ').width;
      if (m > maxW) maxW = m;
    });
    ctx.restore();
    item.w = Math.ceil(maxW + 12);
    item.h = Math.ceil(lines.length * sz * 1.28 + 6);
  }

  function syncSelectedBar() {
    var bar = global.document.getElementById('contextPdfItemBar');
    if (!bar) return;
    var items = getPageOverlays(state.currentPage);
    var item = (state.selectedItemIdx >= 0 && items[state.selectedItemIdx]) ? items[state.selectedItemIdx] : null;
    if (!item) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;

    var isText = item.type === 'text';
    var byId = function (id) { return global.document.getElementById(id); };
    byId('btnPdfItemEdit').hidden = !isText;
    byId('selPdfItemFont').hidden = !isText;
    byId('btnPdfItemDec').hidden = !(isText || item.type === 'check');
    byId('pdfItemSizeLabel').hidden = !(isText || item.type === 'check');
    byId('btnPdfItemInc').hidden = !(isText || item.type === 'check');
    byId('btnPdfItemBold').hidden = !isText;
    byId('btnPdfItemItalic').hidden = !isText;
    byId('btnPdfItemUnder').hidden = !isText;
    byId('chkPdfItemHasBg').parentElement.hidden = !isText;
    byId('inpPdfItemBg').hidden = !isText;

    if (isText) {
      byId('selPdfItemFont').value = item.fontFamily || 'Kalpurush, Noto Sans Bengali, sans-serif';
      byId('btnPdfItemBold').classList.toggle('active', !!item.bold);
      byId('btnPdfItemItalic').classList.toggle('active', !!item.italic);
      byId('btnPdfItemUnder').classList.toggle('active', !!item.underline);
      byId('chkPdfItemHasBg').checked = !!item.hasBg;
      byId('inpPdfItemBg').value = item.bgColor || '#ffffff';
    }
    if (isText || item.type === 'check') {
      byId('pdfItemSizeLabel').textContent = Math.round(item.fontSize || 16) + 'px';
    }
    byId('inpPdfItemColor').value = item.color || '#111827';
  }

  function renderCurrentPage() {
    if (!state.pdfDocProxy) return Promise.resolve();
    var bgCanvas = global.document.getElementById('pdfBgCanvas');
    var ovCanvas = global.document.getElementById('pdfOverlayCanvas');
    var hint = global.document.getElementById('pdfEmptyHint');
    if (!bgCanvas || !ovCanvas) return Promise.resolve();

    return state.pdfDocProxy.getPage(state.currentPage).then(function (page) {
      var viewport = page.getViewport({ scale: state.renderScale });
      bgCanvas.width = Math.round(viewport.width);
      bgCanvas.height = Math.round(viewport.height);
      ovCanvas.width = bgCanvas.width;
      ovCanvas.height = bgCanvas.height;

      if (hint) hint.hidden = true;
      updatePageIndicator();
      applyPdfZoom();

      var ctx = bgCanvas.getContext('2d');
      return page.render({ canvasContext: ctx, viewport: viewport }).promise;
    }).then(function () {
      redrawOverlays();
      syncSelectedBar();
    });
  }

  function drawOverlayItemsToCtx(ctx, items, scaleFactor, showSelection) {
    var s = scaleFactor || 1;
    items.forEach(function (item, idx) {
      ctx.save();
      if (item.type === 'whiteout') {
        ctx.fillStyle = item.color || '#ffffff';
        ctx.fillRect(item.x * s, item.y * s, item.w * s, item.h * s);
      } else if (item.type === 'text') {
        var fSize = Math.round((item.fontSize || 16) * s);
        if (item.hasBg) {
          ctx.fillStyle = item.bgColor || '#ffffff';
          ctx.fillRect(item.x * s, item.y * s, (item.w || 80) * s, (item.h || fSize * 1.3) * s);
        }
        var fontPrefix = (item.italic ? 'italic ' : '') + (item.bold ? 'bold ' : '');
        ctx.font = fontPrefix + fSize + 'px ' + (item.fontFamily || 'Kalpurush, Noto Sans Bengali, sans-serif');
        ctx.fillStyle = item.color || '#111827';
        ctx.textBaseline = 'top';
        var lines = String(item.text || '').split('\n');
        lines.forEach(function (ln, li) {
          var lx = item.x * s + 4 * s;
          var ly = item.y * s + 2 * s + li * (fSize * 1.28);
          ctx.fillText(ln, lx, ly);
          if (item.underline && ln) {
            var tw = ctx.measureText(ln).width;
            ctx.strokeStyle = item.color || '#111827';
            ctx.lineWidth = Math.max(1, fSize * 0.07);
            ctx.beginPath();
            ctx.moveTo(lx, ly + fSize * 1.05);
            ctx.lineTo(lx + tw, ly + fSize * 1.05);
            ctx.stroke();
          }
        });
      } else if (item.type === 'check') {
        var cSize = Math.round((item.fontSize || 22) * s);
        ctx.font = 'bold ' + cSize + 'px sans-serif';
        ctx.fillStyle = item.color || '#111827';
        ctx.textBaseline = 'top';
        ctx.fillText('✓', item.x * s, item.y * s);
      } else if (item.type === 'image' && item.imgEl) {
        ctx.drawImage(item.imgEl, item.x * s, item.y * s, item.w * s, item.h * s);
      }

      if (showSelection && idx === state.selectedItemIdx) {
        var bw = (item.w || 80) * s;
        var bh = (item.h || 24) * s;
        var bx = item.x * s;
        var by = item.y * s;
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
        ctx.setLineDash([]);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(bx + bw - 10, by + bh - 10, 20, 20);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText('⤡', bx + bw, by + bh);
      }
      ctx.restore();
    });
  }

  function redrawOverlays() {
    var ovCanvas = global.document.getElementById('pdfOverlayCanvas');
    if (!ovCanvas) return;
    var ctx = ovCanvas.getContext('2d');
    ctx.clearRect(0, 0, ovCanvas.width, ovCanvas.height);

    var items = getPageOverlays(state.currentPage);
    drawOverlayItemsToCtx(ctx, items, 1, true);

    if (state.dragging && state.dragMode === 'whiteout-draw' && state.dragStart && state.dragEnd) {
      var x = Math.min(state.dragStart.x, state.dragEnd.x);
      var y = Math.min(state.dragStart.y, state.dragEnd.y);
      var w = Math.abs(state.dragEnd.x - state.dragStart.x);
      var h = Math.abs(state.dragEnd.y - state.dragStart.y);
      ctx.save();
      ctx.fillStyle = state.activeWhiteoutPreviewColor || global.document.getElementById('inpPdfWhiteColor').value || '#ffffff';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#3b82f6';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  function samplePixelHex(x, y) {
    var bg = global.document.getElementById('pdfBgCanvas');
    if (!bg) return '#111827';
    var px = bg.getContext('2d').getImageData(
      Math.max(0, Math.min(bg.width - 1, Math.round(x))),
      Math.max(0, Math.min(bg.height - 1, Math.round(y))),
      1, 1
    ).data;
    return '#' + [px[0], px[1], px[2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  function sampleInkAndPaperColors(x, y, w, h) {
    var bg = global.document.getElementById('pdfBgCanvas');
    if (!bg) return { ink: '#111827', paper: '#ffffff' };

    var pad = 4;
    var sx = Math.max(0, Math.round(x - pad));
    var sy = Math.max(0, Math.round(y - pad));
    var sw = Math.max(6, Math.min(bg.width - sx, Math.round((w || 40) + pad * 2)));
    var sh = Math.max(6, Math.min(bg.height - sy, Math.round((h || 24) + pad * 2)));
    var data = bg.getContext('2d').getImageData(sx, sy, sw, sh).data;

    var pixels = [];
    var darkestVal = 999, inkRgb = [17, 24, 39];
    var step = Math.max(1, Math.floor((sw * sh) / 900));

    for (var p = 0; p < sw * sh; p += step) {
      var i = p * 4;
      var r = data[i], g = data[i + 1], b = data[i + 2];
      var lum = r * 0.299 + g * 0.587 + b * 0.114;
      if (lum < darkestVal) {
        darkestVal = lum;
        inkRgb = [r, g, b];
      }
      pixels.push({ lum: lum, r: r, g: g, b: b });
    }

    pixels.sort(function (a, b) { return b.lum - a.lum; });
    var takeCount = Math.max(1, Math.floor(pixels.length * 0.25));
    var sumR = 0, sumG = 0, sumB = 0;
    for (var k = 0; k < takeCount; k++) {
      sumR += pixels[k].r;
      sumG += pixels[k].g;
      sumB += pixels[k].b;
    }
    var paperRgb = [Math.round(sumR / takeCount), Math.round(sumG / takeCount), Math.round(sumB / takeCount)];

    var toHex = function (rgb) {
      return '#' + rgb.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
    };
    return {
      ink: darkestVal < 200 ? toHex(inkRgb) : '#111827',
      paper: toHex(paperRgb)
    };
  }

  function resolveEraseColorForBox(x, y, w, h) {
    var autoChk = global.document.getElementById('chkPdfAutoEraseColor');
    var colorInp = global.document.getElementById('inpPdfWhiteColor');
    if (autoChk && autoChk.checked) {
      var cols = sampleInkAndPaperColors(x, y, w, h);
      if (colorInp) colorInp.value = cols.paper;
      return cols.paper;
    }
    return (colorInp && colorInp.value) || '#ffffff';
  }

  function openAddOrEditTextModal(opts) {
    var existing = opts.existingItem || null;
    var defaultSize = existing ? existing.fontSize : (opts.fontSize || Number(global.document.getElementById('selPdfFontSize').value) || 20);
    var defaultColor = existing ? existing.color : (opts.color || global.document.getElementById('inpPdfTextColor').value || '#111827');
    var defaultFont = existing ? existing.fontFamily : 'Kalpurush, Noto Sans Bengali, sans-serif';
    var defaultBg = existing ? existing.bgColor : (opts.bgColor || global.document.getElementById('inpPdfWhiteColor').value || '#ffffff');
    var defaultHasBg = existing ? !!existing.hasBg : !!opts.hasBg;

    EWE.ui.openModal({
      title: existing ? '✏️ লেখা পরিবর্তন ও স্টাইল' : 'T PDF-এর ওপর বাংলা / ইংরেজি লিখুন',
      html:
        '<textarea id="pdfAddTxtArea" class="ocr-textarea" style="min-height:86px;" placeholder="এখানে লিখুন...">' + (existing ? existing.text : (opts.prefill || '')).replace(/</g, '&lt;') + '</textarea>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Font</label>' +
            '<select id="pdfAddFont" class="form-select">' +
              '<option value="Kalpurush, Noto Sans Bengali, sans-serif">Kalpurush</option>' +
              '<option value="Nikosh, Noto Serif Bengali, serif">Nikosh</option>' +
              '<option value="Noto Sans Bengali, sans-serif">Noto Sans</option>' +
              '<option value="Tinos, Times New Roman, serif">Times New Roman</option>' +
              '<option value="Arimo, Arial, sans-serif">Arial</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">Size (px)</label><input id="pdfAddSz" class="form-input" type="number" min="8" max="96" value="' + Math.round(defaultSize) + '" /></div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
          '<label class="checkbox-inline"><input id="pdfAddBold" type="checkbox"' + (existing && existing.bold ? ' checked' : '') + ' /> Bold</label>' +
          '<label class="checkbox-inline"><input id="pdfAddItalic" type="checkbox"' + (existing && existing.italic ? ' checked' : '') + ' /> Italic</label>' +
          '<label class="checkbox-inline"><input id="pdfAddUnder" type="checkbox"' + (existing && existing.underline ? ' checked' : '') + ' /> Underline</label>' +
          '<label class="checkbox-inline"><input id="pdfAddHasBg" type="checkbox"' + (defaultHasBg ? ' checked' : '') + ' /> পেছনের লেখা ঢাকুন (BG)</label>' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">টেক্সট রঙ</label><input id="pdfAddCol" type="color" value="' + defaultColor + '" /></div>' +
          '<div class="field-group"><label class="field-label">পেছনের ব্যাকগ্রাউন্ড রঙ</label><input id="pdfAddBgCol" type="color" value="' + defaultBg + '" /></div>' +
        '</div>',
      buttons: [
        {
          label: existing ? 'Update Text' : 'Place & Adjust',
          className: 'btn btn-primary',
          onClick: function () {
            var txt = global.document.getElementById('pdfAddTxtArea').value;
            if (!txt.trim()) return;
            var fam = global.document.getElementById('pdfAddFont').value;
            var sz = Math.max(8, Math.min(96, Number(global.document.getElementById('pdfAddSz').value) || 18));
            var col = global.document.getElementById('pdfAddCol').value;
            var bold = global.document.getElementById('pdfAddBold').checked;
            var italic = global.document.getElementById('pdfAddItalic').checked;
            var underline = global.document.getElementById('pdfAddUnder').checked;
            var hasBg = global.document.getElementById('pdfAddHasBg').checked;
            var bgColor = global.document.getElementById('pdfAddBgCol').value;
            var ov = global.document.getElementById('pdfOverlayCanvas');
            var ctx = ov.getContext('2d');

            if (existing) {
              existing.text = txt;
              existing.fontFamily = fam;
              existing.fontSize = sz;
              existing.color = col;
              existing.bold = bold;
              existing.italic = italic;
              existing.underline = underline;
              existing.hasBg = hasBg;
              existing.bgColor = bgColor;
              measureTextBox(existing, ctx);
            } else {
              var newItem = {
                type: 'text',
                x: opts.x,
                y: opts.y,
                text: txt,
                fontFamily: fam,
                fontSize: sz,
                color: col,
                bold: bold,
                italic: italic,
                underline: underline,
                hasBg: hasBg,
                bgColor: bgColor
              };
              measureTextBox(newItem, ctx);
              var list = getPageOverlays(state.currentPage);
              list.push(newItem);
              state.selectedItemIdx = list.length - 1;
              setPdfTool('select');
            }
            EWE.ui.closeModal();
            redrawOverlays();
            syncSelectedBar();
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelector('#pdfAddFont').value = defaultFont;
      }
    });
  }

  function handleReplaceTap(pt) {
    if (!state.pdfDocProxy) return;
    state.pdfDocProxy.getPage(state.currentPage).then(function (page) {
      var vp = page.getViewport({ scale: state.renderScale });
      return page.getTextContent().then(function (tc) {
        var best = null;
        var bestDist = 99999;

        (tc.items || []).forEach(function (it) {
          if (!it.str || !it.str.trim()) return;
          var tx = global.pdfjsLib.Util.transform(vp.transform, it.transform);
          var fontH = Math.hypot(tx[2], tx[3]) || 16;
          var x = tx[4];
          var y = tx[5] - fontH;
          var w = Math.max(20, (it.width || 40) * state.renderScale);
          var h = fontH * 1.25;

          var cx = x + w / 2;
          var cy = y + h / 2;
          var inside = pt.x >= x - 14 && pt.x <= x + w + 14 && pt.y >= y - 12 && pt.y <= y + h + 12;
          var dist = inside ? Math.hypot(pt.x - cx, pt.y - cy) * 0.2 : Math.hypot(pt.x - cx, pt.y - cy);
          if (dist < bestDist && dist < 85) {
            bestDist = dist;
            best = { str: it.str, x: x, y: y, w: w, h: h, fontSize: fontH };
          }
        });

        if (best) {
          var cols = sampleInkAndPaperColors(best.x, best.y, best.w, best.h);
          getPageOverlays(state.currentPage).push({
            type: 'whiteout',
            x: best.x - 2,
            y: best.y - 2,
            w: best.w + 6,
            h: best.h + 4,
            color: cols.paper
          });
          redrawOverlays();
          openAddOrEditTextModal({
            x: best.x,
            y: best.y,
            prefill: best.str,
            fontSize: Math.round(best.fontSize),
            color: cols.ink,
            bgColor: cols.paper,
            hasBg: false
          });
        } else {
          var scannedCols = sampleInkAndPaperColors(pt.x - 25, pt.y - 14, 70, 32);
          openAddOrEditTextModal({
            x: pt.x - 10,
            y: pt.y - 12,
            prefill: '',
            fontSize: Number(global.document.getElementById('selPdfFontSize').value) || 20,
            color: scannedCols.ink,
            bgColor: scannedCols.paper,
            hasBg: true
          });
        }
      });
    });
  }

  function openPdfSignatureModal(pt) {
    EWE.ui.openModal({
      title: '✒️ PDF স্বাক্ষর / সিল আঁকুন',
      html:
        '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">' +
          '<input id="pdfSignColor" type="color" value="#1e3a8a" />' +
          '<input id="pdfSignSize" type="range" min="1" max="10" value="3" />' +
          '<button id="btnPdfSignClear" class="btn btn-sm" type="button">Clear</button>' +
        '</div>' +
        '<canvas id="pdfSignCanvas" width="380" height="160" style="width:100%;background:#ffffff;border:1px solid #475569;border-radius:6px;touch-action:none;"></canvas>',
      buttons: [
        {
          label: 'Place on PDF',
          className: 'btn btn-primary',
          onClick: function () {
            var cv = global.document.getElementById('pdfSignCanvas');
            var url = cv.toDataURL('image/png');
            var img = new Image();
            img.onload = function () {
              var list = getPageOverlays(state.currentPage);
              list.push({ type: 'image', x: pt.x, y: pt.y, w: 180, h: 76, imgEl: img, dataUrl: url });
              state.selectedItemIdx = list.length - 1;
              setPdfTool('select');
              EWE.ui.closeModal();
              redrawOverlays();
              syncSelectedBar();
            };
            img.src = url;
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        var cv = body.querySelector('#pdfSignCanvas');
        var ctx = cv.getContext('2d');
        ctx.lineCap = 'round';
        var down = false;
        var ptFn = function (ev) {
          var r = cv.getBoundingClientRect();
          return { x: (ev.clientX - r.left) * (cv.width / r.width), y: (ev.clientY - r.top) * (cv.height / r.height) };
        };
        cv.addEventListener('pointerdown', function (e) {
          down = true;
          var p = ptFn(e);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.strokeStyle = body.querySelector('#pdfSignColor').value;
          ctx.lineWidth = Number(body.querySelector('#pdfSignSize').value || 3);
        });
        cv.addEventListener('pointermove', function (e) {
          if (!down) return;
          var p = ptFn(e);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        });
        global.addEventListener('pointerup', function () { down = false; });
        body.querySelector('#btnPdfSignClear').addEventListener('click', function () {
          ctx.clearRect(0, 0, cv.width, cv.height);
        });
      }
    });
  }

  function isOnResizeHandle(item, pt) {
    if (!item) return false;
    var bx = item.x + (item.w || 80);
    var by = item.y + (item.h || 24);
    return pt.x >= bx - 24 && pt.x <= bx + 28 && pt.y >= by - 24 && pt.y <= by + 28;
  }

  function hitTestItem(items, pt) {
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      var w = it.w || 80;
      var h = it.h || 28;
      if (pt.x >= it.x - 8 && pt.x <= it.x + w + 8 && pt.y >= it.y - 8 && pt.y <= it.y + h + 8) {
        return i;
      }
    }
    return -1;
  }

  function bindCanvasEvents() {
    var ov = global.document.getElementById('pdfOverlayCanvas');
    var area = global.document.getElementById('pdfEditorCanvasArea');
    if (!ov) return;

    ov.style.touchAction = 'none';

    var activePointers = {};
    var getPt = function (e) {
      var rect = ov.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (ov.width / rect.width),
        y: (e.clientY - rect.top) * (ov.height / rect.height)
      };
    };

    ov.addEventListener('pointerdown', function (e) {
      if (!state.pdfDocProxy) return;
      activePointers[e.pointerId] = true;
      if (Object.keys(activePointers).length > 1) {
        state.dragging = false;
        state.dragMode = null;
        return;
      }

      var pt = getPt(e);
      var items = getPageOverlays(state.currentPage);

      if (state.tool === 'pan') {
        state.dragging = true;
        state.dragMode = 'pan-scroll';
        state.panStart = {
          clientX: e.clientX,
          clientY: e.clientY,
          scrollLeft: area ? area.scrollLeft : 0,
          scrollTop: area ? area.scrollTop : 0
        };
        return;
      }

      if (state.tool === 'pick-paper' || state.tool === 'pick-ink') {
        var sampled = samplePixelHex(pt.x, pt.y);
        if (state.tool === 'pick-paper') {
          var autoChk = global.document.getElementById('chkPdfAutoEraseColor');
          if (autoChk) autoChk.checked = false;
          global.document.getElementById('inpPdfWhiteColor').value = sampled;
          if (state.selectedItemIdx >= 0 && items[state.selectedItemIdx]) {
            var curIt = items[state.selectedItemIdx];
            if (curIt.type === 'whiteout') curIt.color = sampled;
            else if (curIt.type === 'text') { curIt.bgColor = sampled; curIt.hasBg = true; }
          }
          EWE.ui.showToast('কাগজের রঙ নেওয়া হয়েছে: ' + sampled);
        } else {
          global.document.getElementById('inpPdfTextColor').value = sampled;
          if (state.selectedItemIdx >= 0 && items[state.selectedItemIdx]) {
            items[state.selectedItemIdx].color = sampled;
          }
          EWE.ui.showToast('লেখার রঙ নেওয়া হয়েছে: ' + sampled);
        }
        setPdfTool('select');
        redrawOverlays();
        syncSelectedBar();
        return;
      }

      if (state.tool === 'select') {
        if (state.selectedItemIdx >= 0 && items[state.selectedItemIdx] && isOnResizeHandle(items[state.selectedItemIdx], pt)) {
          var rItem = items[state.selectedItemIdx];
          state.dragging = true;
          state.dragMode = 'resize';
          state.resizeStart = {
            x: pt.x,
            y: pt.y,
            w: rItem.w || 80,
            h: rItem.h || 28,
            fontSize: rItem.fontSize || 16
          };
          return;
        }

        state.selectedItemIdx = hitTestItem(items, pt);
        if (state.selectedItemIdx !== -1) {
          var sel = items[state.selectedItemIdx];
          state.dragging = true;
          state.dragMode = 'move';
          state.dragOffset = { dx: pt.x - sel.x, dy: pt.y - sel.y };
        } else {
          // Touching empty canvas in Select/Scroll mode smoothly pans in all 4 directions!
          state.dragging = true;
          state.dragMode = 'pan-scroll';
          state.panStart = {
            clientX: e.clientX,
            clientY: e.clientY,
            scrollLeft: area ? area.scrollLeft : 0,
            scrollTop: area ? area.scrollTop : 0
          };
        }
        redrawOverlays();
        syncSelectedBar();
        return;
      }

      if (state.tool === 'replace') {
        handleReplaceTap(pt);
        return;
      }

      if (state.tool === 'whiteout') {
        state.dragging = true;
        state.dragMode = 'whiteout-draw';
        state.dragStart = pt;
        state.dragEnd = pt;
        state.activeWhiteoutPreviewColor = resolveEraseColorForBox(pt.x - 10, pt.y - 10, 20, 20);
      } else if (state.tool === 'text') {
        openAddOrEditTextModal({ x: pt.x, y: pt.y });
      } else if (state.tool === 'check') {
        var sz = Number(global.document.getElementById('selPdfFontSize').value) || 22;
        var col = global.document.getElementById('inpPdfTextColor').value || '#111827';
        items.push({ type: 'check', x: pt.x - 8, y: pt.y - 10, w: sz + 8, h: sz + 8, fontSize: sz + 4, color: col });
        state.selectedItemIdx = items.length - 1;
        setPdfTool('select');
        redrawOverlays();
        syncSelectedBar();
      } else if (state.tool === 'sign') {
        openPdfSignatureModal(pt);
      }
    });

    ov.addEventListener('pointermove', function (e) {
      if (!state.dragging || Object.keys(activePointers).length > 1) return;

      if (state.dragMode === 'pan-scroll' && area && state.panStart) {
        area.scrollLeft = state.panStart.scrollLeft - (e.clientX - state.panStart.clientX);
        area.scrollTop = state.panStart.scrollTop - (e.clientY - state.panStart.clientY);
        return;
      }

      var pt = getPt(e);
      var items = getPageOverlays(state.currentPage);
      var it = items[state.selectedItemIdx];

      if (state.dragMode === 'move' && it && state.dragOffset) {
        it.x = pt.x - state.dragOffset.dx;
        it.y = pt.y - state.dragOffset.dy;
        redrawOverlays();
      } else if (state.dragMode === 'resize' && it && state.resizeStart) {
        var newW = Math.max(18, state.resizeStart.w + (pt.x - state.resizeStart.x));
        var newH = Math.max(14, state.resizeStart.h + (pt.y - state.resizeStart.y));
        if (it.type === 'text') {
          var scaleRatio = newH / Math.max(14, state.resizeStart.h);
          it.fontSize = Math.max(8, Math.min(110, state.resizeStart.fontSize * scaleRatio));
          measureTextBox(it, ov.getContext('2d'));
          syncSelectedBar();
        } else if (it.type === 'check') {
          it.fontSize = Math.max(12, Math.min(96, newH));
          it.w = it.fontSize + 6;
          it.h = it.fontSize + 6;
          syncSelectedBar();
        } else {
          it.w = newW;
          it.h = newH;
        }
        redrawOverlays();
      } else if (state.dragMode === 'whiteout-draw') {
        state.dragEnd = pt;
        redrawOverlays();
      }
    });

    var finishDrag = function (e) {
      if (e && e.pointerId !== undefined) delete activePointers[e.pointerId];
      if (!state.dragging) return;

      if (state.dragMode === 'whiteout-draw' && state.dragStart && state.dragEnd) {
        var x = Math.min(state.dragStart.x, state.dragEnd.x);
        var y = Math.min(state.dragStart.y, state.dragEnd.y);
        var w = Math.abs(state.dragEnd.x - state.dragStart.x);
        var h = Math.abs(state.dragEnd.y - state.dragStart.y);
        if (w > 6 && h > 6) {
          var eraseColor = resolveEraseColorForBox(x, y, w, h);
          var list = getPageOverlays(state.currentPage);
          list.push({
            type: 'whiteout',
            x: x,
            y: y,
            w: w,
            h: h,
            color: eraseColor
          });
          state.selectedItemIdx = list.length - 1;
          setPdfTool('select');
        }
      }
      state.dragging = false;
      state.dragMode = null;
      state.dragStart = null;
      state.dragEnd = null;
      state.panStart = null;
      redrawOverlays();
      syncSelectedBar();
    };

    global.addEventListener('pointerup', finishDrag);
    global.addEventListener('pointercancel', finishDrag);

    if (area) {
      var isPinching = false, pinchDist = 0, pinchZoom = 100;
      area.addEventListener('touchstart', function (e) {
        if (e.touches.length === 2) {
          if (e.cancelable) e.preventDefault();
          isPinching = true;
          state.dragging = false;
          state.dragMode = null;
          pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          pinchZoom = state.viewZoom;
        }
      }, { passive: false });
      area.addEventListener('touchmove', function (e) {
        if (e.touches.length === 2) {
          if (e.cancelable) e.preventDefault();
          var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          if (!isPinching || pinchDist <= 0) {
            isPinching = true;
            pinchDist = d;
            pinchZoom = state.viewZoom;
            return;
          }
          state.viewZoom = Math.max(40, Math.min(300, Math.round(pinchZoom * (d / pinchDist))));
          applyPdfZoom();
        }
      }, { passive: false });
      area.addEventListener('touchend', function (e) {
        if (e.touches.length < 2) { isPinching = false; pinchDist = 0; }
      }, { passive: true });
      area.addEventListener('touchcancel', function () {
        isPinching = false;
        pinchDist = 0;
      }, { passive: true });
    }
  }

  function loadPdfBuffer(arrayBuffer, fileName) {
    ensureWorker();
    if (!global.pdfjsLib) {
      EWE.ui.showToast('pdf.js লাইব্রেরি লোড হয়নি');
      return;
    }
    state.pdfBytes = new Uint8Array(arrayBuffer);
    state.fileName = fileName || 'document.pdf';
    state.overlaysByPage = {};
    state.selectedItemIdx = -1;

    global.pdfjsLib.getDocument({ data: state.pdfBytes.slice(0) }).promise.then(function (proxy) {
      state.pdfDocProxy = proxy;
      state.totalPages = proxy.numPages;
      state.currentPage = 1;
      return renderCurrentPage();
    }).then(function () {
      fitPdfZoom();
    }).catch(function (err) {
      EWE.ui.showToast('PDF লোড ব্যর্থ: ' + (err && err.message ? err.message : 'Invalid PDF'));
    });
  }

  function exportEditedPdf() {
    if (!state.pdfBytes || !global.PDFLib) {
      EWE.ui.showToast('প্রথমে একটি PDF ফাইল খুলুন');
      return;
    }
    EWE.ui.showToast('এডিটেড PDF সেভ হচ্ছে...');

    global.PDFLib.PDFDocument.load(state.pdfBytes).then(function (pdfDoc) {
      var pages = pdfDoc.getPages();
      var tasks = Promise.resolve();

      Object.keys(state.overlaysByPage).forEach(function (pageKey) {
        var pageNum = Number(pageKey);
        var items = state.overlaysByPage[pageNum];
        if (!items || items.length === 0 || !pages[pageNum - 1]) return;

        tasks = tasks.then(function () {
          return state.pdfDocProxy.getPage(pageNum).then(function (pProxy) {
            var vp = pProxy.getViewport({ scale: state.renderScale });
            var hiScale = 2;
            var off = global.document.createElement('canvas');
            off.width = Math.round(vp.width * hiScale);
            off.height = Math.round(vp.height * hiScale);
            var ctx = off.getContext('2d');
            drawOverlayItemsToCtx(ctx, items, hiScale, false);

            var pngDataUrl = off.toDataURL('image/png');
            return pdfDoc.embedPng(pngDataUrl).then(function (embeddedPng) {
              var targetPage = pages[pageNum - 1];
              var sz = targetPage.getSize();
              targetPage.drawImage(embeddedPng, { x: 0, y: 0, width: sz.width, height: sz.height });
            });
          });
        });
      });

      return tasks.then(function () { return pdfDoc.save(); });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var outName = state.fileName.replace(/\.pdf$/i, '') + '_edited.pdf';
      return EWE.storage.saveExportFile(blob, outName, 'application/pdf', 'PDF');
    }).then(function (res) {
      EWE.ui.showToast('এডিটেড PDF সেভ হয়েছে: ' + (res.path || 'Documents/EASY WORD EDITOR/PDF'));
    }).catch(function (err) {
      EWE.ui.showToast('PDF Export ত্রুটি: ' + (err && err.message ? err.message : 'Error'));
    });
  }

  function extractPdfToWord() {
    if (!state.pdfDocProxy) {
      EWE.ui.showToast('প্রথমে একটি PDF খুলুন');
      return;
    }
    EWE.ui.showToast('PDF থেকে লেখা সংগ্রহ করা হচ্ছে...');
    var allText = [];
    var chain = Promise.resolve();
    for (var p = 1; p <= state.totalPages; p++) {
      (function (pageIdx) {
        chain = chain.then(function () {
          return state.pdfDocProxy.getPage(pageIdx).then(function (page) {
            return page.getTextContent();
          }).then(function (tc) {
            var line = tc.items.map(function (it) { return it.str; }).join(' ').trim();
            if (line) allText.push('<p>' + line.replace(/</g, '&lt;') + '</p>');
          });
        });
      })(p);
    }

    chain.then(function () {
      if (allText.length === 0) {
        var bg = global.document.getElementById('pdfBgCanvas');
        if (bg && EWE.ocr) {
          EWE.ui.showToast('এটি স্ক্যান করা PDF — অফলাইন OCR-এ পাঠানো হচ্ছে');
          EWE.ocr.runOcrOnImageDataUrl(bg.toDataURL('image/png'));
        }
        return;
      }
      var doc = EWE.doc.createDefaultDocument({
        title: state.fileName.replace(/\.pdf$/i, ''),
        contentHtml: allText.join('')
      });
      EWE.app.openDocumentInEditor(doc);
      EWE.ui.showToast('PDF থেকে Word-এ আনা হয়েছে (সেভ করতে 💾 Save চাপুন)');
    });
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    bindCanvasEvents();

    byId('btnPdfImport').addEventListener('click', function () {
      var inp = byId('hiddenPdfInput');
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () { loadPdfBuffer(r.result, f.name); };
        r.readAsArrayBuffer(f);
        inp.value = '';
      };
      inp.click();
    });

    byId('btnPdfPrevPage').addEventListener('click', function () {
      if (state.currentPage > 1) { state.currentPage--; state.selectedItemIdx = -1; renderCurrentPage(); }
    });
    byId('btnPdfNextPage').addEventListener('click', function () {
      if (state.currentPage < state.totalPages) { state.currentPage++; state.selectedItemIdx = -1; renderCurrentPage(); }
    });

    byId('btnPdfZoomOut').addEventListener('click', function () {
      state.viewZoom = Math.max(40, state.viewZoom - 20);
      applyPdfZoom();
    });
    byId('btnPdfZoomIn').addEventListener('click', function () {
      state.viewZoom = Math.min(300, state.viewZoom + 20);
      applyPdfZoom();
    });
    byId('btnPdfZoomFit').addEventListener('click', fitPdfZoom);

    global.document.querySelectorAll('.pdf-tool-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setPdfTool(btn.dataset.pdftool);
        redrawOverlays();
      });
    });

    byId('inpPdfWhiteColor').addEventListener('input', function () {
      var autoChk = byId('chkPdfAutoEraseColor');
      if (autoChk) autoChk.checked = false;
    });

    byId('btnPdfPickPaper').addEventListener('click', function () {
      setPdfTool('pick-paper');
      EWE.ui.showToast('কাগজের যেকোনো খালি জায়গায় ট্যাপ করে রঙ তুলুন');
    });
    byId('btnPdfPickInk').addEventListener('click', function () {
      setPdfTool('pick-ink');
      EWE.ui.showToast('PDF-এর যেকোনো অক্ষরের ওপর ট্যাপ করে কালার তুলুন');
    });

    var getSelItem = function () {
      var list = getPageOverlays(state.currentPage);
      return (state.selectedItemIdx >= 0 && list[state.selectedItemIdx]) ? list[state.selectedItemIdx] : null;
    };

    byId('btnPdfItemEdit').addEventListener('click', function () {
      var it = getSelItem();
      if (it && it.type === 'text') openAddOrEditTextModal({ existingItem: it });
    });
    byId('selPdfItemFont').addEventListener('change', function (e) {
      var it = getSelItem();
      if (!it || it.type !== 'text') return;
      it.fontFamily = e.target.value;
      measureTextBox(it, byId('pdfOverlayCanvas').getContext('2d'));
      redrawOverlays();
    });
    byId('btnPdfItemDec').addEventListener('click', function () {
      var it = getSelItem();
      if (!it) return;
      it.fontSize = Math.max(8, (it.fontSize || 16) - 1);
      if (it.type === 'text') measureTextBox(it, byId('pdfOverlayCanvas').getContext('2d'));
      redrawOverlays();
      syncSelectedBar();
    });
    byId('btnPdfItemInc').addEventListener('click', function () {
      var it = getSelItem();
      if (!it) return;
      it.fontSize = Math.min(96, (it.fontSize || 16) + 1);
      if (it.type === 'text') measureTextBox(it, byId('pdfOverlayCanvas').getContext('2d'));
      redrawOverlays();
      syncSelectedBar();
    });
    byId('btnPdfItemBold').addEventListener('click', function () {
      var it = getSelItem();
      if (!it || it.type !== 'text') return;
      it.bold = !it.bold;
      measureTextBox(it, byId('pdfOverlayCanvas').getContext('2d'));
      redrawOverlays();
      syncSelectedBar();
    });
    byId('btnPdfItemItalic').addEventListener('click', function () {
      var it = getSelItem();
      if (!it || it.type !== 'text') return;
      it.italic = !it.italic;
      measureTextBox(it, byId('pdfOverlayCanvas').getContext('2d'));
      redrawOverlays();
      syncSelectedBar();
    });
    byId('btnPdfItemUnder').addEventListener('click', function () {
      var it = getSelItem();
      if (!it || it.type !== 'text') return;
      it.underline = !it.underline;
      redrawOverlays();
      syncSelectedBar();
    });
    byId('inpPdfItemColor').addEventListener('input', function (e) {
      var it = getSelItem();
      if (!it) return;
      it.color = e.target.value;
      redrawOverlays();
    });
    byId('chkPdfItemHasBg').addEventListener('change', function (e) {
      var it = getSelItem();
      if (!it || it.type !== 'text') return;
      it.hasBg = e.target.checked;
      redrawOverlays();
    });
    byId('inpPdfItemBg').addEventListener('input', function (e) {
      var it = getSelItem();
      if (!it || it.type !== 'text') return;
      it.bgColor = e.target.value;
      it.hasBg = true;
      byId('chkPdfItemHasBg').checked = true;
      redrawOverlays();
    });
    byId('btnPdfItemDup').addEventListener('click', function () {
      var it = getSelItem();
      if (!it) return;
      var list = getPageOverlays(state.currentPage);
      var copy = Object.assign({}, it, { x: it.x + 14, y: it.y + 14 });
      list.push(copy);
      state.selectedItemIdx = list.length - 1;
      redrawOverlays();
      syncSelectedBar();
    });
    byId('btnPdfItemDel').addEventListener('click', function () {
      var list = getPageOverlays(state.currentPage);
      if (state.selectedItemIdx >= 0 && list[state.selectedItemIdx]) {
        list.splice(state.selectedItemIdx, 1);
        state.selectedItemIdx = -1;
        redrawOverlays();
        syncSelectedBar();
      }
    });

    byId('btnPdfInsertImage').addEventListener('click', function () {
      if (!state.pdfDocProxy) return;
      var inp = byId('hiddenImageInput');
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          var img = new Image();
          img.onload = function () {
            var w = Math.min(200, img.width);
            var h = Math.round(w * (img.height / Math.max(1, img.width)));
            var list = getPageOverlays(state.currentPage);
            list.push({ type: 'image', x: 40, y: 40, w: w, h: h, imgEl: img, dataUrl: r.result });
            state.selectedItemIdx = list.length - 1;
            setPdfTool('select');
            redrawOverlays();
            syncSelectedBar();
          };
          img.src = r.result;
        };
        r.readAsDataURL(f);
        inp.value = '';
      };
      inp.click();
    });

    byId('btnPdfUndo').addEventListener('click', function () {
      var list = getPageOverlays(state.currentPage);
      if (list.length) {
        list.pop();
        state.selectedItemIdx = -1;
        redrawOverlays();
        syncSelectedBar();
      }
    });

    byId('btnPdfExportEdited').addEventListener('click', exportEditedPdf);
    byId('btnPdfExtractToWord').addEventListener('click', extractPdfToWord);
  }

  EWE.pdfEditor = {
    init: init
  };
})(window);
