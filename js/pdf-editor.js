/* ==========================================================================
   EASY WORD EDITOR - PDF Edit & White-out Studio
   Uses bundled pdf.js (rendering/extract) & pdf-lib (high-DPI export)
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
    renderScale: 1.8,
    tool: 'select', // 'select' | 'whiteout' | 'text' | 'check' | 'sign'
    overlaysByPage: {}, // { [pageNum]: Array<OverlayItem> }
    dragging: false,
    dragStart: null,
    dragEnd: null,
    selectedItemIdx: -1,
    dragOffset: null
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
    if (el) el.textContent = 'Page ' + state.currentPage + ' / ' + state.totalPages;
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

      var ctx = bgCanvas.getContext('2d');
      return page.render({ canvasContext: ctx, viewport: viewport }).promise;
    }).then(function () {
      redrawOverlays();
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
        ctx.font = fSize + 'px ' + (item.fontFamily || 'Kalpurush, Noto Sans Bengali, sans-serif');
        ctx.fillStyle = item.color || '#111827';
        ctx.textBaseline = 'top';
        var lines = String(item.text || '').split('\n');
        lines.forEach(function (ln, li) {
          ctx.fillText(ln, item.x * s, item.y * s + li * (fSize * 1.25));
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
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        var bw = item.w || 80;
        var bh = item.h || 24;
        ctx.strokeRect(item.x * s - 2, item.y * s - 2, bw * s + 4, bh * s + 4);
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
    drawOverlayItemsToCtx(ctx, items, 1, state.tool === 'select');

    // Live drag preview for whiteout box
    if (state.dragging && state.tool === 'whiteout' && state.dragStart && state.dragEnd) {
      var x = Math.min(state.dragStart.x, state.dragEnd.x);
      var y = Math.min(state.dragStart.y, state.dragEnd.y);
      var w = Math.abs(state.dragEnd.x - state.dragStart.x);
      var h = Math.abs(state.dragEnd.y - state.dragStart.y);
      ctx.save();
      ctx.fillStyle = global.document.getElementById('inpPdfWhiteColor').value || '#ffffff';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#3b82f6';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  function openAddTextModal(pt) {
    var fontSize = Number(global.document.getElementById('selPdfFontSize').value) || 16;
    var color = global.document.getElementById('inpPdfTextColor').value || '#111827';
    EWE.ui.openModal({
      title: 'T PDF-এর ওপর বাংলা / ইংরেজি লিখুন',
      html:
        '<textarea id="pdfAddTxtArea" class="ocr-textarea" style="min-height:90px;" placeholder="এখানে লিখুন..."></textarea>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Font</label>' +
            '<select id="pdfAddFont" class="form-select">' +
              '<option value="Kalpurush, Noto Sans Bengali, sans-serif">Kalpurush</option>' +
              '<option value="Nikosh, Noto Serif Bengali, serif">Nikosh</option>' +
              '<option value="Tinos, Times New Roman, serif">Times New Roman</option>' +
              '<option value="Arimo, Arial, sans-serif">Arial</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">Size (px)</label><input id="pdfAddSz" class="form-input" type="number" min="8" max="72" value="' + fontSize + '" /></div>' +
        '</div>',
      buttons: [
        {
          label: 'Place Text',
          className: 'btn btn-primary',
          onClick: function () {
            var txt = global.document.getElementById('pdfAddTxtArea').value;
            var fam = global.document.getElementById('pdfAddFont').value;
            var sz = Number(global.document.getElementById('pdfAddSz').value) || 16;
            if (!txt.trim()) return;
            getPageOverlays(state.currentPage).push({
              type: 'text',
              x: pt.x,
              y: pt.y,
              w: Math.max(80, txt.length * sz * 0.6),
              h: sz * 1.4,
              text: txt,
              fontFamily: fam,
              fontSize: sz,
              color: color
            });
            EWE.ui.closeModal();
            redrawOverlays();
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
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
              getPageOverlays(state.currentPage).push({
                type: 'image',
                x: pt.x,
                y: pt.y,
                w: 160,
                h: 68,
                imgEl: img,
                dataUrl: url
              });
              EWE.ui.closeModal();
              redrawOverlays();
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

  function hitTestItem(items, pt) {
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      var w = it.w || 80;
      var h = it.h || 28;
      if (pt.x >= it.x && pt.x <= it.x + w && pt.y >= it.y && pt.y <= it.y + h) {
        return i;
      }
    }
    return -1;
  }

  function bindCanvasEvents() {
    var ov = global.document.getElementById('pdfOverlayCanvas');
    if (!ov) return;

    var getPt = function (e) {
      var rect = ov.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (ov.width / rect.width),
        y: (e.clientY - rect.top) * (ov.height / rect.height)
      };
    };

    ov.addEventListener('pointerdown', function (e) {
      if (!state.pdfDocProxy) return;
      var pt = getPt(e);
      var items = getPageOverlays(state.currentPage);

      if (state.tool === 'select') {
        state.selectedItemIdx = hitTestItem(items, pt);
        if (state.selectedItemIdx !== -1) {
          var sel = items[state.selectedItemIdx];
          state.dragging = true;
          state.dragOffset = { dx: pt.x - sel.x, dy: pt.y - sel.y };
        }
        redrawOverlays();
        return;
      }

      if (state.tool === 'whiteout') {
        state.dragging = true;
        state.dragStart = pt;
        state.dragEnd = pt;
      } else if (state.tool === 'text') {
        openAddTextModal(pt);
      } else if (state.tool === 'check') {
        var sz = Number(global.document.getElementById('selPdfFontSize').value) || 20;
        var col = global.document.getElementById('inpPdfTextColor').value || '#111827';
        items.push({ type: 'check', x: pt.x - 8, y: pt.y - 10, w: sz, h: sz, fontSize: sz + 4, color: col });
        redrawOverlays();
      } else if (state.tool === 'sign') {
        openPdfSignatureModal(pt);
      }
    });

    ov.addEventListener('pointermove', function (e) {
      if (!state.dragging) return;
      var pt = getPt(e);
      if (state.tool === 'select' && state.selectedItemIdx !== -1) {
        var it = getPageOverlays(state.currentPage)[state.selectedItemIdx];
        if (it && state.dragOffset) {
          it.x = pt.x - state.dragOffset.dx;
          it.y = pt.y - state.dragOffset.dy;
          redrawOverlays();
        }
      } else if (state.tool === 'whiteout') {
        state.dragEnd = pt;
        redrawOverlays();
      }
    });

    global.addEventListener('pointerup', function () {
      if (!state.dragging) return;
      if (state.tool === 'whiteout' && state.dragStart && state.dragEnd) {
        var x = Math.min(state.dragStart.x, state.dragEnd.x);
        var y = Math.min(state.dragStart.y, state.dragEnd.y);
        var w = Math.abs(state.dragEnd.x - state.dragStart.x);
        var h = Math.abs(state.dragEnd.y - state.dragStart.y);
        if (w > 6 && h > 6) {
          getPageOverlays(state.currentPage).push({
            type: 'whiteout',
            x: x,
            y: y,
            w: w,
            h: h,
            color: global.document.getElementById('inpPdfWhiteColor').value || '#ffffff'
          });
        }
      }
      state.dragging = false;
      state.dragStart = null;
      state.dragEnd = null;
      redrawOverlays();
    });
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
      var ovCanvas = global.document.getElementById('pdfOverlayCanvas');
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
              targetPage.drawImage(embeddedPng, {
                x: 0,
                y: 0,
                width: sz.width,
                height: sz.height
              });
            });
          });
        });
      });

      return tasks.then(function () {
        return pdfDoc.save();
      });
    }).then(function (outBytes) {
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      var outName = state.fileName.replace(/\.pdf$/i, '') + '_edited.pdf';
      return EWE.storage.saveExportFile(blob, outName, 'application/pdf', 'PDF');
    }).then(function (res) {
      EWE.ui.showToast('এডিটেড PDF সেভ হয়েছে: ' + (res.path || 'PDF'));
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
        // Scanned image PDF -> send current rendered page straight to Offline OCR!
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
      EWE.storage.saveDocument(doc);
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
      if (state.currentPage > 1) {
        state.currentPage--;
        state.selectedItemIdx = -1;
        renderCurrentPage();
      }
    });
    byId('btnPdfNextPage').addEventListener('click', function () {
      if (state.currentPage < state.totalPages) {
        state.currentPage++;
        state.selectedItemIdx = -1;
        renderCurrentPage();
      }
    });

    global.document.querySelectorAll('.pdf-tool-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tool = btn.dataset.pdftool;
        global.document.querySelectorAll('.pdf-tool-btn').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        redrawOverlays();
      });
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
            getPageOverlays(state.currentPage).push({
              type: 'image',
              x: 40,
              y: 40,
              w: w,
              h: h,
              imgEl: img,
              dataUrl: r.result
            });
            redrawOverlays();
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
      }
    });

    byId('btnPdfExportEdited').addEventListener('click', exportEditedPdf);
    byId('btnPdfExtractToWord').addEventListener('click', extractPdfToWord);
  }

  EWE.pdfEditor = {
    init: init
  };
})(window);
