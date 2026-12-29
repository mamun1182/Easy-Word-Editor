/* ==========================================================================
   EASY WORD EDITOR - Multi-Page PDF, HD ~300 DPI PNG/JPG, TXT/HTML & Print
   Preserves Solid & Multi-Color Page Backgrounds + Clean 3-Slot Headers/Footers
   Shared Namespace: window.EWE.pdf
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  function preparePrintClones() {
    var prevMode = EWE.pagination.getMode();
    if (prevMode !== 'print') {
      EWE.pagination.setMode('print');
    }
    var pages = Array.prototype.slice.call(global.document.querySelectorAll('#pagesContainer .doc-page'));
    return { prevMode: prevMode, pages: pages };
  }

  function cloneCleanPageForRender(pageEl) {
    var clone = pageEl.cloneNode(true);
    clone.style.boxShadow = 'none';
    clone.style.margin = '0';
    clone.style.transform = 'none';
    clone.querySelectorAll('.margin-guide-box, .page-lock-badge, .ewe-page-break-marker').forEach(function (el) {
      el.remove();
    });
    clone.querySelectorAll('.doc-stamp-gap').forEach(function (el) {
      el.style.borderBottom = 'none';
      el.textContent = '';
    });
    clone.querySelectorAll('.doc-header-zone, .doc-footer-zone').forEach(function (el) {
      el.style.border = 'none';
    });
    clone.querySelectorAll('.doc-hf-slot, .doc-header-text, .doc-footer-text, .doc-left-margin-note').forEach(function (el) {
      if (!el.textContent.trim()) {
        el.style.visibility = 'hidden';
      }
      el.style.border = 'none';
      el.style.background = 'transparent';
    });
    return clone;
  }

  function renderPageToCanvas(pageEl, scale, pageColor, pageBgCss) {
    if (typeof global.html2pdf !== 'function') {
      return Promise.reject(new Error('html2pdf library missing'));
    }
    var solidFallback = pageColor || '#ffffff';
    var bgCss = pageBgCss || solidFallback;
    var host = global.document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.background = bgCss;
    var cleanPage = cloneCleanPageForRender(pageEl);
    cleanPage.style.background = bgCss;
    host.appendChild(cleanPage);
    global.document.body.appendChild(host);

    return global.html2pdf()
      .set({
        html2canvas: {
          scale: scale || 2,
          useCORS: true,
          backgroundColor: solidFallback,
          logging: false
        }
      })
      .from(cleanPage)
      .toCanvas()
      .get('canvas')
      .then(function (canvas) {
        if (host.parentNode) host.parentNode.removeChild(host);
        return canvas;
      })
      .catch(function (err) {
        if (host.parentNode) host.parentNode.removeChild(host);
        throw err;
      });
  }

  function exportMultiPagePdf() {
    if (!global.PDFLib || !global.PDFLib.PDFDocument) {
      EWE.ui.showToast('pdf-lib লাইব্রেরি লোড হয়নি');
      return;
    }

    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    var ps = docModel.pageSetup;
    var metrics = EWE.pagination.getPageMetrics(docModel);
    var prep = preparePrintClones();

    EWE.ui.showToast('Multi-Page PDF তৈরি হচ্ছে (' + prep.pages.length + ' পেজ)...');

    global.PDFLib.PDFDocument.create().then(function (pdfDoc) {
      var widthPt = metrics.widthMm * 2.83465;
      var heightPt = metrics.heightMm * 2.83465;

      var chain = Promise.resolve();
      prep.pages.forEach(function (pg) {
        chain = chain.then(function () {
          return renderPageToCanvas(pg, 2.2, ps.pageColor, ps.pageBgCss).then(function (canvas) {
            var jpgUrl = canvas.toDataURL('image/jpeg', 0.94);
            return pdfDoc.embedJpg(jpgUrl).then(function (embedded) {
              var pdfPage = pdfDoc.addPage([widthPt, heightPt]);
              pdfPage.drawImage(embedded, { x: 0, y: 0, width: widthPt, height: heightPt });
            });
          });
        });
      });

      return chain.then(function () { return pdfDoc.save(); });
    }).then(function (pdfBytes) {
      var blob = new Blob([pdfBytes], { type: 'application/pdf' });
      var fname = (docModel.title || 'document').replace(/[\\/:*?"<>|]/g, '_') + '.pdf';
      return EWE.storage.saveExportFile(blob, fname, 'application/pdf', 'PDF');
    }).then(function (res) {
      if (prep.prevMode !== 'print') EWE.pagination.setMode(prep.prevMode);
      EWE.ui.showToast('PDF সেভ হয়েছে: ' + (res.path || 'Documents/EASY WORD EDITOR/PDF'));
    }).catch(function (err) {
      if (prep.prevMode !== 'print') EWE.pagination.setMode(prep.prevMode);
      EWE.ui.showToast('PDF Export ত্রুটি: ' + (err && err.message ? err.message : 'Error'));
    });
  }

  function exportHdImages(format) {
    var isJpg = format === 'jpg';
    var mime = isJpg ? 'image/jpeg' : 'image/png';
    var ext = isJpg ? '.jpg' : '.png';

    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    var ps = docModel.pageSetup;
    var prep = preparePrintClones();
    var baseTitle = (docModel.title || 'page').replace(/[\\/:*?"<>|]/g, '_');

    EWE.ui.showToast('~300 DPI HD Image তৈরি হচ্ছে (' + prep.pages.length + ' পেজ)...');

    var chain = Promise.resolve();
    prep.pages.forEach(function (pg, idx) {
      chain = chain.then(function () {
        return renderPageToCanvas(pg, 3.125, ps.pageColor, ps.pageBgCss).then(function (canvas) {
          return new Promise(function (resolve) {
            canvas.toBlob(function (blob) {
              var fname = prep.pages.length > 1 ? baseTitle + '_Page_' + (idx + 1) + ext : baseTitle + ext;
              EWE.storage.saveExportFile(blob, fname, mime, 'Images').then(resolve);
            }, mime, 0.96);
          });
        });
      });
    });

    chain.then(function () {
      if (prep.prevMode !== 'print') EWE.pagination.setMode(prep.prevMode);
      EWE.ui.showToast('HD ইমেজ সেভ হয়েছে: Documents/EASY WORD EDITOR/Images');
    }).catch(function (err) {
      if (prep.prevMode !== 'print') EWE.pagination.setMode(prep.prevMode);
      EWE.ui.showToast('Image Export ব্যর্থ: ' + (err && err.message ? err.message : 'Error'));
    });
  }

  function exportPlainText() {
    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    var temp = global.document.createElement('div');
    temp.innerHTML = docModel.contentHtml || '';
    var txt = temp.innerText || temp.textContent || '';
    var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    var fname = (docModel.title || 'document').replace(/[\\/:*?"<>|]/g, '_') + '.txt';
    EWE.storage.saveExportFile(blob, fname, 'text/plain', 'Other').then(function () {
      EWE.ui.showToast('TXT সেভ হয়েছে: Documents/EASY WORD EDITOR/Other');
    });
  }

  function exportStandaloneHtml() {
    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    var bg = (docModel.pageSetup && (docModel.pageSetup.pageBgCss || docModel.pageSetup.pageColor)) || '#ffffff';
    var htmlDoc =
      '<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8">' +
      '<title>' + (docModel.title || 'Document').replace(/</g, '&lt;') + '</title>' +
      '<style>body{background:' + bg + ';font-family:Kalpurush,sans-serif;max-width:820px;margin:24px auto;padding:16px;line-height:1.5;color:#111827;min-height:100vh;}table{width:100%;border-collapse:collapse;}td,th{border:1px solid #374151;padding:6px;}</style>' +
      '</head><body>' + (docModel.contentHtml || '') + '</body></html>';
    var blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    var fname = (docModel.title || 'document').replace(/[\\/:*?"<>|]/g, '_') + '.html';
    EWE.storage.saveExportFile(blob, fname, 'text/html', 'Other').then(function () {
      EWE.ui.showToast('HTML সেভ হয়েছে: Documents/EASY WORD EDITOR/Other');
    });
  }

  function exportSingleDocJson() {
    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    var payload = { app: 'EASY WORD EDITOR', version: 1, documents: [docModel] };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var fname = (docModel.title || 'document').replace(/[\\/:*?"<>|]/g, '_') + '.json';
    EWE.storage.saveExportFile(blob, fname, 'application/json', 'Backups').then(function () {
      EWE.ui.showToast('JSON ব্যাকআপ সেভ হয়েছে: Documents/EASY WORD EDITOR/Backups');
    });
  }

  function printDocument() {
    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
    setTimeout(function () {
      if (global.AndroidOffice && typeof global.AndroidOffice.printDocument === 'function') {
        global.AndroidOffice.printDocument(docModel.title || 'EASY WORD EDITOR');
      } else if (typeof global.print === 'function') {
        global.print();
      }
    }, 150);
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    byId('btnExportPdf').addEventListener('click', exportMultiPagePdf);
    byId('btnExportPng').addEventListener('click', function () { exportHdImages('png'); });
    byId('btnExportJpg').addEventListener('click', function () { exportHdImages('jpg'); });
    byId('btnExportTxt').addEventListener('click', exportPlainText);
    byId('btnExportHtml').addEventListener('click', exportStandaloneHtml);
    byId('btnExportJson').addEventListener('click', exportSingleDocJson);
    byId('btnPrintDoc').addEventListener('click', printDocument);
  }

  EWE.pdf = {
    init: init,
    exportMultiPagePdf: exportMultiPagePdf,
    exportHdImages: exportHdImages,
    exportPlainText: exportPlainText,
    exportStandaloneHtml: exportStandaloneHtml,
    exportSingleDocJson: exportSingleDocJson,
    printDocument: printDocument
  };
})(window);
