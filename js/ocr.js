/* ==========================================================================
   EASY WORD EDITOR - 100% Offline Bangla + English OCR Scanner
   Uses bundled Tesseract.js v5 + local assets/ocr/lang/ (ben + eng)
   Shared Namespace: window.EWE.ocr
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    imageLoaded: false,
    running: false
  };

  function drawImageToOcrCanvas(img, applyCleanup) {
    var canvas = global.document.getElementById('ocrPreviewCanvas');
    var hint = global.document.getElementById('ocrNoImageHint');
    if (!canvas) return;

    var scale = img.width < 1200 ? Math.min(2, 1200 / Math.max(1, img.width)) : 1;
    var w = Math.round(img.width * scale);
    var h = Math.round(img.height * scale);
    canvas.width = w;
    canvas.height = h;

    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    if (applyCleanup) {
      var imgData = ctx.getImageData(0, 0, w, h);
      var d = imgData.data;
      // Grayscale + adaptive contrast boost for sharper Bangla matra & conjuncts
      var contrast = 1.45;
      var intercept = 128 * (1 - contrast);
      for (var i = 0; i < d.length; i += 4) {
        var gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        var boosted = Math.max(0, Math.min(255, gray * contrast + intercept));
        d[i] = d[i + 1] = d[i + 2] = boosted;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    state.imageLoaded = true;
    if (hint) hint.hidden = true;
  }

  function loadSourceImage(dataUrl) {
    var img = new Image();
    img.onload = function () {
      var clean = global.document.getElementById('chkOcrClean').checked;
      drawImageToOcrCanvas(img, clean);
      state.rawImg = img;
    };
    img.src = dataUrl;
  }

  function pickOcrImage(useCamera) {
    var inp = global.document.getElementById(useCamera ? 'hiddenCameraInput' : 'hiddenImageInput');
    if (!inp) return;
    inp.onchange = function () {
      var file = inp.files && inp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        loadSourceImage(reader.result);
      };
      reader.readAsDataURL(file);
      inp.value = '';
    };
    inp.click();
  }

  function updateProgress(pct, label) {
    var wrap = global.document.getElementById('ocrProgressWrap');
    var bar = global.document.getElementById('ocrProgressBar');
    var txt = global.document.getElementById('ocrProgressText');
    if (!wrap) return;
    wrap.hidden = false;
    if (bar) bar.style.width = Math.max(5, Math.min(100, Math.round(pct * 100))) + '%';
    if (txt) txt.textContent = label || 'Scanning...';
  }

  function runOfflineOcr() {
    if (!state.imageLoaded) {
      EWE.ui.showToast('প্রথমে একটি ছবি নির্বাচন করুন');
      return;
    }
    if (state.running) return;
    if (!global.Tesseract || typeof global.Tesseract.createWorker !== 'function') {
      EWE.ui.showToast('Tesseract OCR ইঞ্জিন লোড হয়নি');
      return;
    }

    state.running = true;
    var lang = global.document.getElementById('selOcrLang').value || 'ben+eng';
    var canvas = global.document.getElementById('ocrPreviewCanvas');
    var outArea = global.document.getElementById('ocrOutputText');

    updateProgress(0.08, 'অফলাইন বাংলা/ইংরেজি মডেল লোড হচ্ছে...');

    global.Tesseract.createWorker(lang, 1, {
      workerPath: 'assets/ocr/worker.min.js',
      corePath: 'assets/ocr/',
      langPath: 'assets/ocr/lang',
      workerBlobURL: false,
      gzip: true,
      logger: function (m) {
        if (m && m.status) {
          updateProgress(m.progress || 0.25, m.status + ' (' + Math.round((m.progress || 0) * 100) + '%)');
        }
      }
    }).then(function (worker) {
      return worker.recognize(canvas).then(function (res) {
        return worker.terminate().then(function () {
          return res;
        });
      });
    }).then(function (res) {
      state.running = false;
      global.document.getElementById('ocrProgressWrap').hidden = true;
      var text = (res && res.data && res.data.text) ? res.data.text.trim() : '';
      if (outArea) outArea.value = text;
      EWE.ui.showToast(text ? 'OCR স্ক্যান সম্পন্ন হয়েছে!' : 'ছবিতে কোনো পরিষ্কার লেখা পাওয়া যায়নি');
    }).catch(function (err) {
      state.running = false;
      global.document.getElementById('ocrProgressWrap').hidden = true;
      EWE.ui.showToast('OCR ত্রুটি: ' + (err && err.message ? err.message : 'Failed'));
    });
  }

  function runOcrOnImageDataUrl(dataUrl) {
    EWE.app.switchView('ocr');
    loadSourceImage(dataUrl);
  }

  function textToParagraphHtml(raw) {
    return String(raw || '')
      .split(/\r?\n/)
      .map(function (line) {
        var safe = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return '<p>' + (safe || '<br>') + '</p>';
      })
      .join('');
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };

    byId('btnOcrPickGallery').addEventListener('click', function () { pickOcrImage(false); });
    byId('btnOcrPickCamera').addEventListener('click', function () { pickOcrImage(true); });
    byId('chkOcrClean').addEventListener('change', function (e) {
      if (state.rawImg) drawImageToOcrCanvas(state.rawImg, e.target.checked);
    });
    byId('btnRunOcr').addEventListener('click', runOfflineOcr);

    byId('btnOcrInsertCurrent').addEventListener('click', function () {
      var text = byId('ocrOutputText').value.trim();
      if (!text) return;
      EWE.app.switchView('editor');
      EWE.doc.insertHtmlAtCaret(textToParagraphHtml(text));
      EWE.ui.showToast('OCR লেখা ডকুমেন্টে যুক্ত হয়েছে');
    });

    byId('btnOcrNewDoc').addEventListener('click', function () {
      var text = byId('ocrOutputText').value.trim();
      if (!text) return;
      var doc = EWE.doc.createDefaultDocument({
        title: 'OCR Scanned Document',
        contentHtml: textToParagraphHtml(text),
        defaultFont: EWE.app.getSettings().defaultFont
      });
      EWE.app.openDocumentInEditor(doc);
      EWE.storage.saveDocument(doc);
    });

    byId('btnOcrCopyText').addEventListener('click', function () {
      var text = byId('ocrOutputText').value;
      if (!text) return;
      if (global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard.writeText(text).then(function () {
          EWE.ui.showToast('টেক্সট কপি হয়েছে');
        });
      } else {
        byId('ocrOutputText').select();
        global.document.execCommand('copy');
        EWE.ui.showToast('টেক্সট কপি হয়েছে');
      }
    });
  }

  EWE.ocr = {
    init: init,
    runOcrOnImageDataUrl: runOcrOnImageDataUrl
  };
})(window);
