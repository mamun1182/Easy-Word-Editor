/* ==========================================================================
   EASY WORD EDITOR - Full MS Paint Studio (Box/Lasso Cut-Move, Fill, Shapes, Text)
   Shared Namespace: window.EWE.paint
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    tool: 'box-select',
    zoom: 100,
    history: [],
    historyIdx: -1,
    maxHistory: 30,
    drawing: false,
    startPt: null,
    lastPt: null,
    lassoPoints: [],
    selection: null, // { x, y, w, h, lassoPoly?: Array }
    floatingSel: null, // { x, y, w, h, canvas: HTMLCanvasElement, mode: 'move'|'resize', dragDx, dragDy }
    clipboardCanvas: null,
    initialized: false
  };

  function getMainCanvas() { return global.document.getElementById('paintMainCanvas'); }
  function getUiCanvas() { return global.document.getElementById('paintUiCanvas'); }
  function getFg() { return global.document.getElementById('inpPaintFg').value || '#111827'; }
  function getBg() { return global.document.getElementById('inpPaintBg').value || '#ffffff'; }
  function getSize() { return Number(global.document.getElementById('rngPaintSize').value) || 4; }
  function getOpacity() { return (Number(global.document.getElementById('rngPaintOpacity').value) || 100) / 100; }

  function pushUndo() {
    var cv = getMainCanvas();
    if (!cv) return;
    var snap = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
    if (state.historyIdx < state.history.length - 1) {
      state.history = state.history.slice(0, state.historyIdx + 1);
    }
    state.history.push({ width: cv.width, height: cv.height, data: snap });
    if (state.history.length > state.maxHistory) state.history.shift();
    state.historyIdx = state.history.length - 1;
  }

  function restoreHistory(idx) {
    if (idx < 0 || idx >= state.history.length) return;
    state.historyIdx = idx;
    var snap = state.history[idx];
    var cv = getMainCanvas();
    var ui = getUiCanvas();
    cv.width = snap.width;
    cv.height = snap.height;
    ui.width = snap.width;
    ui.height = snap.height;
    cv.getContext('2d').putImageData(snap.data, 0, 0);
    state.floatingSel = null;
    state.selection = null;
    applyZoom();
    redrawUi();
  }

  function applyZoom() {
    var stage = global.document.getElementById('paintCanvasStage');
    var lbl = global.document.getElementById('paintZoomLabel');
    var cv = getMainCanvas();
    if (stage && cv) {
      stage.style.width = Math.round(cv.width * (state.zoom / 100)) + 'px';
      stage.style.height = Math.round(cv.height * (state.zoom / 100)) + 'px';
      cv.style.width = '100%';
      cv.style.height = '100%';
      var ui = getUiCanvas();
      if (ui) {
        ui.style.width = '100%';
        ui.style.height = '100%';
      }
    }
    if (lbl) lbl.textContent = state.zoom + '%';
  }

  function resetBlankCanvas(w, h) {
    var cv = getMainCanvas();
    var ui = getUiCanvas();
    cv.width = w || 1080;
    cv.height = h || 720;
    ui.width = cv.width;
    ui.height = cv.height;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = getBg();
    ctx.fillRect(0, 0, cv.width, cv.height);
    state.selection = null;
    state.floatingSel = null;
    state.history = [];
    state.historyIdx = -1;
    pushUndo();
    applyZoom();
    redrawUi();
  }

  function commitFloatingSelection() {
    if (!state.floatingSel) return;
    var cv = getMainCanvas();
    var ctx = cv.getContext('2d');
    var f = state.floatingSel;
    ctx.drawImage(f.canvas, f.x, f.y, f.w, f.h);
    state.floatingSel = null;
    state.selection = null;
    pushUndo();
    redrawUi();
  }

  function makeTransparentWhite(canvas) {
    var ctx = canvas.getContext('2d');
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i] > 236 && d[i + 1] > 236 && d[i + 2] > 236) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function liftSelection(isCut) {
    if (state.floatingSel) commitFloatingSelection();
    var sel = state.selection;
    if (!sel || sel.w < 2 || sel.h < 2) {
      EWE.ui.showToast('প্রথমে Box বা Lasso দিয়ে অংশ সিলেক্ট করুন');
      return false;
    }

    var main = getMainCanvas();
    var mCtx = main.getContext('2d');
    var clip = global.document.createElement('canvas');
    clip.width = Math.round(sel.w);
    clip.height = Math.round(sel.h);
    var cCtx = clip.getContext('2d');

    if (sel.lassoPoly && sel.lassoPoly.length > 2) {
      cCtx.save();
      cCtx.beginPath();
      sel.lassoPoly.forEach(function (pt, i) {
        if (i === 0) cCtx.moveTo(pt.x - sel.x, pt.y - sel.y);
        else cCtx.lineTo(pt.x - sel.x, pt.y - sel.y);
      });
      cCtx.closePath();
      cCtx.clip();
      cCtx.drawImage(main, sel.x, sel.y, sel.w, sel.h, 0, 0, sel.w, sel.h);
      cCtx.restore();
    } else {
      cCtx.drawImage(main, sel.x, sel.y, sel.w, sel.h, 0, 0, sel.w, sel.h);
    }

    if (global.document.getElementById('chkPaintTransparentSel').checked) {
      makeTransparentWhite(clip);
    }

    if (isCut) {
      mCtx.save();
      mCtx.fillStyle = getBg();
      if (sel.lassoPoly && sel.lassoPoly.length > 2) {
        mCtx.beginPath();
        sel.lassoPoly.forEach(function (pt, i) {
          if (i === 0) mCtx.moveTo(pt.x, pt.y);
          else mCtx.lineTo(pt.x, pt.y);
        });
        mCtx.closePath();
        mCtx.fill();
      } else {
        mCtx.fillRect(sel.x, sel.y, sel.w, sel.h);
      }
      mCtx.restore();
      pushUndo();
    }

    state.clipboardCanvas = clip;
    if (isCut) {
      state.floatingSel = {
        x: sel.x,
        y: sel.y,
        w: sel.w,
        h: sel.h,
        canvas: clip
      };
      state.selection = null;
      redrawUi();
    } else {
      EWE.ui.showToast('সিলেকশন Copy হয়েছে (Paste বাটনে ট্যাপ করুন)');
    }
    return true;
  }

  /* ========================================================================
     Flood Fill (Paint Bucket)
     ======================================================================== */
  function hexToRgb(hex) {
    var clean = hex.replace('#', '');
    return [
      parseInt(clean.substr(0, 2), 16) || 0,
      parseInt(clean.substr(2, 2), 16) || 0,
      parseInt(clean.substr(4, 2), 16) || 0
    ];
  }

  function floodFill(startX, startY) {
    var cv = getMainCanvas();
    var ctx = cv.getContext('2d');
    var w = cv.width;
    var h = cv.height;
    var sx = Math.floor(startX);
    var sy = Math.floor(startY);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;

    var imgData = ctx.getImageData(0, 0, w, h);
    var d = imgData.data;
    var idx0 = (sy * w + sx) * 4;
    var sr = d[idx0], sg = d[idx0 + 1], sb = d[idx0 + 2], sa = d[idx0 + 3];
    var fillRgb = hexToRgb(getFg());
    var fr = fillRgb[0], fg = fillRgb[1], fb = fillRgb[2], fa = Math.round(getOpacity() * 255);

    if (Math.abs(sr - fr) < 4 && Math.abs(sg - fg) < 4 && Math.abs(sb - fb) < 4 && Math.abs(sa - fa) < 4) {
      return;
    }

    var tol = 32;
    var match = function (idx) {
      return Math.abs(d[idx] - sr) <= tol &&
        Math.abs(d[idx + 1] - sg) <= tol &&
        Math.abs(d[idx + 2] - sb) <= tol &&
        Math.abs(d[idx + 3] - sa) <= tol;
    };

    var stack = [[sx, sy]];
    var visited = new Uint8Array(w * h);

    while (stack.length > 0) {
      var pt = stack.pop();
      var x = pt[0], y = pt[1];
      var pIdx = y * w + x;
      if (x < 0 || x >= w || y < 0 || y >= h || visited[pIdx]) continue;
      var cIdx = pIdx * 4;
      if (!match(cIdx)) continue;

      visited[pIdx] = 1;
      d[cIdx] = fr;
      d[cIdx + 1] = fg;
      d[cIdx + 2] = fb;
      d[cIdx + 3] = fa;

      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }

    ctx.putImageData(imgData, 0, 0);
    pushUndo();
  }

  /* ========================================================================
     Shapes Drawing Helper
     ======================================================================== */
  function drawShapeOnCtx(ctx, type, p1, p2) {
    var x = Math.min(p1.x, p2.x);
    var y = Math.min(p1.y, p2.y);
    var w = Math.abs(p2.x - p1.x);
    var h = Math.abs(p2.y - p1.y);
    var fillOn = global.document.getElementById('chkPaintShapeFill').checked;

    ctx.save();
    ctx.globalAlpha = getOpacity();
    ctx.strokeStyle = getFg();
    ctx.fillStyle = getBg();
    ctx.lineWidth = getSize();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    if (type === 'line') {
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
    } else if (type === 'rect') {
      ctx.rect(x, y, w, h);
    } else if (type === 'roundrect') {
      var r = Math.min(18, w / 4, h / 4);
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    } else if (type === 'circle') {
      ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    } else if (type === 'triangle') {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
    } else if (type === 'arrow') {
      var angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      var headLen = Math.max(12, getSize() * 3.5);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x - headLen * Math.cos(angle - Math.PI / 6), p2.y - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(p2.x, p2.y);
      ctx.lineTo(p2.x - headLen * Math.cos(angle + Math.PI / 6), p2.y - headLen * Math.sin(angle + Math.PI / 6));
    } else if (type === 'star') {
      var cx = x + w / 2;
      var cy = y + h / 2;
      var outer = Math.min(w, h) / 2;
      var inner = outer * 0.42;
      for (var i = 0; i < 10; i++) {
        var rad = i % 2 === 0 ? outer : inner;
        var a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) ctx.moveTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
        else ctx.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
      }
      ctx.closePath();
    }

    if (fillOn && type !== 'line' && type !== 'arrow') ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function redrawUi() {
    var ui = getUiCanvas();
    if (!ui) return;
    var ctx = ui.getContext('2d');
    ctx.clearRect(0, 0, ui.width, ui.height);

    if (state.floatingSel) {
      var f = state.floatingSel;
      ctx.drawImage(f.canvas, f.x, f.y, f.w, f.h);
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      // Resize handle at bottom-right
      ctx.setLineDash([]);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(f.x + f.w - 10, f.y + f.h - 10, 18, 18);
      ctx.restore();
    }

    if (state.selection) {
      var s = state.selection;
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      if (s.lassoPoly && s.lassoPoly.length > 1) {
        ctx.beginPath();
        s.lassoPoly.forEach(function (pt, i) {
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeRect(s.x, s.y, s.w, s.h);
      }
      ctx.restore();
    }

    if (state.drawing && state.tool === 'lasso-select' && state.lassoPoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      state.lassoPoints.forEach(function (pt, i) {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    if (state.drawing && ['line', 'rect', 'roundrect', 'circle', 'triangle', 'arrow', 'star'].indexOf(state.tool) !== -1 && state.startPt && state.lastPt) {
      drawShapeOnCtx(ctx, state.tool, state.startPt, state.lastPt);
    }
  }

  function openPaintTextModal(pt) {
    EWE.ui.openModal({
      title: 'T ছবির ওপর বাংলা / ইংরেজি লিখুন',
      html:
        '<textarea id="ptTxtVal" class="ocr-textarea" style="min-height:80px;" placeholder="এখানে লিখুন..."></textarea>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Font</label>' +
            '<select id="ptTxtFont" class="form-select"><option value="Kalpurush, sans-serif">Kalpurush</option><option value="Nikosh, serif">Nikosh</option><option value="Arial, sans-serif">Arial</option></select>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">Size (px)</label><input id="ptTxtSize" class="form-input" type="number" min="10" max="120" value="32" /></div>' +
        '</div>' +
        '<label class="checkbox-inline"><input id="ptTxtBold" type="checkbox" checked /> Bold</label>',
      buttons: [
        {
          label: 'Draw Text',
          className: 'btn btn-primary',
          onClick: function () {
            var txt = global.document.getElementById('ptTxtVal').value;
            if (!txt.trim()) return;
            var fam = global.document.getElementById('ptTxtFont').value;
            var sz = Number(global.document.getElementById('ptTxtSize').value) || 32;
            var bold = global.document.getElementById('ptTxtBold').checked ? 'bold ' : '';
            var ctx = getMainCanvas().getContext('2d');
            ctx.save();
            ctx.globalAlpha = getOpacity();
            ctx.fillStyle = getFg();
            ctx.font = bold + sz + 'px ' + fam;
            ctx.textBaseline = 'top';
            txt.split('\n').forEach(function (ln, idx) {
              ctx.fillText(ln, pt.x, pt.y + idx * (sz * 1.25));
            });
            ctx.restore();
            pushUndo();
            EWE.ui.closeModal();
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function bindCanvasPointers() {
    var ui = getUiCanvas();
    if (!ui) return;

    var getPt = function (e) {
      var rect = ui.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (ui.width / rect.width),
        y: (e.clientY - rect.top) * (ui.height / rect.height)
      };
    };

    ui.addEventListener('pointerdown', function (e) {
      var pt = getPt(e);

      // Handle active floating selection move/resize or commit on tap outside
      if (state.floatingSel) {
        var f = state.floatingSel;
        if (pt.x >= f.x + f.w - 18 && pt.x <= f.x + f.w + 18 && pt.y >= f.y + f.h - 18 && pt.y <= f.y + f.h + 18) {
          state.drawing = true;
          f.mode = 'resize';
          return;
        }
        if (pt.x >= f.x && pt.x <= f.x + f.w && pt.y >= f.y && pt.y <= f.y + f.h) {
          state.drawing = true;
          f.mode = 'move';
          f.dragDx = pt.x - f.x;
          f.dragDy = pt.y - f.y;
          return;
        }
        commitFloatingSelection();
      }

      if (state.tool === 'fill') {
        floodFill(pt.x, pt.y);
        return;
      }

      if (state.tool === 'eyedropper') {
        var px = getMainCanvas().getContext('2d').getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
        var hex = '#' + [px[0], px[1], px[2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
        global.document.getElementById('inpPaintFg').value = hex;
        EWE.ui.showToast('রঙ নেওয়া হয়েছে: ' + hex);
        return;
      }

      if (state.tool === 'text') {
        openPaintTextModal(pt);
        return;
      }

      state.drawing = true;
      state.startPt = pt;
      state.lastPt = pt;

      if (state.tool === 'lasso-select') {
        state.lassoPoints = [pt];
      } else if (state.tool === 'pencil' || state.tool === 'brush' || state.tool === 'eraser') {
        var ctx = getMainCanvas().getContext('2d');
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = state.tool === 'eraser' ? 1 : getOpacity();
        ctx.strokeStyle = state.tool === 'eraser' ? getBg() : getFg();
        ctx.lineWidth = state.tool === 'pencil' ? Math.max(1, Math.min(4, getSize())) : getSize();
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
        ctx.stroke();
        ctx.restore();
      }
    });

    ui.addEventListener('pointermove', function (e) {
      if (!state.drawing) return;
      var pt = getPt(e);

      if (state.floatingSel) {
        var f = state.floatingSel;
        if (f.mode === 'move') {
          f.x = pt.x - f.dragDx;
          f.y = pt.y - f.dragDy;
        } else if (f.mode === 'resize') {
          f.w = Math.max(16, pt.x - f.x);
          f.h = Math.max(16, pt.y - f.y);
        }
        redrawUi();
        return;
      }

      if (state.tool === 'pencil' || state.tool === 'brush' || state.tool === 'eraser') {
        var ctx = getMainCanvas().getContext('2d');
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = state.tool === 'eraser' ? 1 : getOpacity();
        ctx.strokeStyle = state.tool === 'eraser' ? getBg() : getFg();
        ctx.lineWidth = state.tool === 'pencil' ? Math.max(1, Math.min(4, getSize())) : getSize();
        ctx.beginPath();
        ctx.moveTo(state.lastPt.x, state.lastPt.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.restore();
        state.lastPt = pt;
        return;
      }

      if (state.tool === 'box-select') {
        state.selection = {
          x: Math.min(state.startPt.x, pt.x),
          y: Math.min(state.startPt.y, pt.y),
          w: Math.abs(pt.x - state.startPt.x),
          h: Math.abs(pt.y - state.startPt.y)
        };
        redrawUi();
        return;
      }

      if (state.tool === 'lasso-select') {
        state.lassoPoints.push(pt);
        redrawUi();
        return;
      }

      state.lastPt = pt;
      redrawUi();
    });

    global.addEventListener('pointerup', function () {
      if (!state.drawing) return;
      state.drawing = false;

      if (state.floatingSel) {
        state.floatingSel.mode = null;
        return;
      }

      if (state.tool === 'pencil' || state.tool === 'brush' || state.tool === 'eraser') {
        pushUndo();
      } else if (state.tool === 'lasso-select' && state.lassoPoints.length > 2) {
        var xs = state.lassoPoints.map(function (p) { return p.x; });
        var ys = state.lassoPoints.map(function (p) { return p.y; });
        var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
        var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
        state.selection = {
          x: minX,
          y: minY,
          w: Math.max(4, maxX - minX),
          h: Math.max(4, maxY - minY),
          lassoPoly: state.lassoPoints.slice()
        };
        state.lassoPoints = [];
        redrawUi();
      } else if (['line', 'rect', 'roundrect', 'circle', 'triangle', 'arrow', 'star'].indexOf(state.tool) !== -1 && state.startPt && state.lastPt) {
        drawShapeOnCtx(getMainCanvas().getContext('2d'), state.tool, state.startPt, state.lastPt);
        pushUndo();
        redrawUi();
      }
    });
  }

  function transformTargetCanvas(mode) {
    var target = state.floatingSel ? state.floatingSel.canvas : getMainCanvas();
    var tmp = global.document.createElement('canvas');
    if (mode === 'rotate90') {
      tmp.width = target.height;
      tmp.height = target.width;
      var tctx = tmp.getContext('2d');
      tctx.translate(tmp.width / 2, tmp.height / 2);
      tctx.rotate(Math.PI / 2);
      tctx.drawImage(target, -target.width / 2, -target.height / 2);
    } else {
      tmp.width = target.width;
      tmp.height = target.height;
      var fctx = tmp.getContext('2d');
      fctx.translate(mode === 'flipH' ? tmp.width : 0, mode === 'flipV' ? tmp.height : 0);
      fctx.scale(mode === 'flipH' ? -1 : 1, mode === 'flipV' ? -1 : 1);
      fctx.drawImage(target, 0, 0);
    }

    if (state.floatingSel) {
      state.floatingSel.canvas = tmp;
      if (mode === 'rotate90') {
        var oldW = state.floatingSel.w;
        state.floatingSel.w = state.floatingSel.h;
        state.floatingSel.h = oldW;
      }
      redrawUi();
    } else {
      var ui = getUiCanvas();
      target.width = tmp.width;
      target.height = tmp.height;
      ui.width = tmp.width;
      ui.height = tmp.height;
      target.getContext('2d').drawImage(tmp, 0, 0);
      pushUndo();
      applyZoom();
    }
  }

  function onOpen() {
    if (!state.initialized) {
      state.initialized = true;
      resetBlankCanvas(1080, 720);
    } else {
      applyZoom();
    }
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    bindCanvasPointers();

    global.document.querySelectorAll('.paint-tool').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (state.floatingSel) commitFloatingSelection();
        state.tool = btn.dataset.ptool;
        global.document.querySelectorAll('.paint-tool').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    byId('btnPaintNewCanvas').addEventListener('click', function () {
      EWE.ui.openModal({
        title: 'New Blank Canvas',
        html:
          '<div class="modal-grid-2">' +
            '<div class="field-group"><label class="field-label">Width (px)</label><input id="pcW" class="form-input" type="number" value="1080" /></div>' +
            '<div class="field-group"><label class="field-label">Height (px)</label><input id="pcH" class="form-input" type="number" value="720" /></div>' +
          '</div>',
        buttons: [
          {
            label: 'Create',
            className: 'btn btn-primary',
            onClick: function () {
              var w = Math.max(100, Number(global.document.getElementById('pcW').value) || 1080);
              var h = Math.max(100, Number(global.document.getElementById('pcH').value) || 720);
              EWE.ui.closeModal();
              resetBlankCanvas(w, h);
            }
          },
          { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
        ]
      });
    });

    byId('btnPaintLoadImage').addEventListener('click', function () {
      var inp = byId('hiddenImageInput');
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          var img = new Image();
          img.onload = function () {
            var cv = getMainCanvas();
            var ui = getUiCanvas();
            var scale = img.width > 1800 ? 1800 / img.width : 1;
            cv.width = Math.round(img.width * scale);
            cv.height = Math.round(img.height * scale);
            ui.width = cv.width;
            ui.height = cv.height;
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            state.floatingSel = null;
            state.selection = null;
            pushUndo();
            applyZoom();
            redrawUi();
          };
          img.src = r.result;
        };
        r.readAsDataURL(f);
        inp.value = '';
      };
      inp.click();
    });

    byId('btnPaintSelectAll').addEventListener('click', function () {
      if (state.floatingSel) commitFloatingSelection();
      var cv = getMainCanvas();
      state.selection = { x: 0, y: 0, w: cv.width, h: cv.height };
      redrawUi();
    });
    byId('btnPaintCut').addEventListener('click', function () { liftSelection(true); });
    byId('btnPaintCopy').addEventListener('click', function () { liftSelection(false); });
    byId('btnPaintPaste').addEventListener('click', function () {
      if (!state.clipboardCanvas) {
        EWE.ui.showToast('প্রথমে কোনো অংশ Cut বা Copy করুন');
        return;
      }
      if (state.floatingSel) commitFloatingSelection();
      state.floatingSel = {
        x: 24,
        y: 24,
        w: state.clipboardCanvas.width,
        h: state.clipboardCanvas.height,
        canvas: state.clipboardCanvas
      };
      redrawUi();
    });
    byId('btnPaintDelSel').addEventListener('click', function () {
      if (state.floatingSel) {
        state.floatingSel = null;
        redrawUi();
      } else if (state.selection) {
        var ctx = getMainCanvas().getContext('2d');
        ctx.fillStyle = getBg();
        ctx.fillRect(state.selection.x, state.selection.y, state.selection.w, state.selection.h);
        state.selection = null;
        pushUndo();
        redrawUi();
      }
    });
    byId('btnPaintCommitSel').addEventListener('click', commitFloatingSelection);

    byId('btnPaintCrop').addEventListener('click', function () {
      if (state.floatingSel) commitFloatingSelection();
      if (!state.selection || state.selection.w < 10 || state.selection.h < 10) {
        EWE.ui.showToast('Crop করতে Box Select দিয়ে অংশ সিলেক্ট করুন');
        return;
      }
      var s = state.selection;
      var main = getMainCanvas();
      var ui = getUiCanvas();
      var cropped = global.document.createElement('canvas');
      cropped.width = Math.round(s.w);
      cropped.height = Math.round(s.h);
      cropped.getContext('2d').drawImage(main, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
      main.width = cropped.width;
      main.height = cropped.height;
      ui.width = cropped.width;
      ui.height = cropped.height;
      main.getContext('2d').drawImage(cropped, 0, 0);
      state.selection = null;
      pushUndo();
      applyZoom();
      redrawUi();
    });

    byId('btnPaintRotate90').addEventListener('click', function () { transformTargetCanvas('rotate90'); });
    byId('btnPaintFlipH').addEventListener('click', function () { transformTargetCanvas('flipH'); });
    byId('btnPaintFlipV').addEventListener('click', function () { transformTargetCanvas('flipV'); });

    byId('btnPaintResize').addEventListener('click', function () {
      var cv = getMainCanvas();
      EWE.ui.openModal({
        title: '⤢ Resize Canvas',
        html:
          '<div class="modal-grid-2">' +
            '<div class="field-group"><label class="field-label">Width (px)</label><input id="prW" class="form-input" type="number" value="' + cv.width + '" /></div>' +
            '<div class="field-group"><label class="field-label">Height (px)</label><input id="prH" class="form-input" type="number" value="' + cv.height + '" /></div>' +
          '</div>',
        buttons: [
          {
            label: 'Resize',
            className: 'btn btn-primary',
            onClick: function () {
              var nw = Math.max(50, Number(global.document.getElementById('prW').value) || cv.width);
              var nh = Math.max(50, Number(global.document.getElementById('prH').value) || cv.height);
              var tmp = global.document.createElement('canvas');
              tmp.width = nw;
              tmp.height = nh;
              var tctx = tmp.getContext('2d');
              tctx.fillStyle = getBg();
              tctx.fillRect(0, 0, nw, nh);
              tctx.drawImage(cv, 0, 0, nw, nh);
              cv.width = nw;
              cv.height = nh;
              getUiCanvas().width = nw;
              getUiCanvas().height = nh;
              cv.getContext('2d').drawImage(tmp, 0, 0);
              pushUndo();
              applyZoom();
              EWE.ui.closeModal();
            }
          }
        ]
      });
    });

    byId('btnPaintUndo').addEventListener('click', function () { restoreHistory(state.historyIdx - 1); });
    byId('btnPaintRedo').addEventListener('click', function () { restoreHistory(state.historyIdx + 1); });
    byId('btnPaintClear').addEventListener('click', function () {
      var cv = getMainCanvas();
      resetBlankCanvas(cv.width, cv.height);
    });
    byId('btnPaintZoomIn').addEventListener('click', function () {
      state.zoom = Math.min(250, state.zoom + 20);
      applyZoom();
    });
    byId('btnPaintZoomOut').addEventListener('click', function () {
      state.zoom = Math.max(40, state.zoom - 20);
      applyZoom();
    });

    byId('btnPaintSaveImage').addEventListener('click', function () {
      if (state.floatingSel) commitFloatingSelection();
      var cv = getMainCanvas();
      EWE.ui.openModal({
        title: '💾 Save HD Image',
        html: '<p class="muted-note">ছবিটি Downloads/EasyWordEditor/Images ফোল্ডারে সেভ হবে:</p>',
        buttons: [
          {
            label: 'Save PNG',
            className: 'btn btn-primary',
            onClick: function () {
              EWE.ui.closeModal();
              cv.toBlob(function (blob) {
                var fname = 'Paint_' + Date.now() + '.png';
                EWE.storage.saveExportFile(blob, fname, 'image/png', 'Images').then(function () {
                  EWE.ui.showToast('PNG সেভ হয়েছে: ' + fname);
                });
              }, 'image/png');
            }
          },
          {
            label: 'Save JPG',
            className: 'btn',
            onClick: function () {
              EWE.ui.closeModal();
              cv.toBlob(function (blob) {
                var fname = 'Paint_' + Date.now() + '.jpg';
                EWE.storage.saveExportFile(blob, fname, 'image/jpeg', 'Images').then(function () {
                  EWE.ui.showToast('JPG সেভ হয়েছে: ' + fname);
                });
              }, 'image/jpeg', 0.95);
            }
          }
        ]
      });
    });

    byId('btnPaintSendToWord').addEventListener('click', function () {
      if (state.floatingSel) commitFloatingSelection();
      var dataUrl = getMainCanvas().toDataURL('image/png');
      EWE.app.switchView('editor');
      EWE.insertTools.insertImageDataUrl(dataUrl);
      EWE.ui.showToast('Paint ছবি Word ডকুমেন্টে যুক্ত হয়েছে');
    });
  }

  EWE.paint = {
    init: init,
    onOpen: onOpen
  };
})(window);
