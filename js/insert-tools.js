/* ==========================================================================
   EASY WORD EDITOR - Interactive Insert Studio (Touch Move, Corner Resize,
   Thickness Control, Type-After Fix, Table Studio, Image Studio, Shapes & Draw)
   Shared Namespace: window.EWE.insertTools
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    activeCell: null,
    activeObj: null,
    activeImageWrap: null,
    activeShapeBox: null,
    dragState: null
  };

  function getEditorScale() {
    if (EWE.pagination && typeof EWE.pagination.getZoom === 'function') {
      return Math.max(0.25, (EWE.pagination.getZoom() || 100) / 100);
    }
    return 1;
  }

  function hideAllContextBars() {
    ['contextTableBar', 'contextImageBar', 'contextShapeBar', 'contextLineBar', 'contextBoxBar'].forEach(function (id) {
      var el = global.document.getElementById(id);
      if (el) el.hidden = true;
    });
  }

  function removeAllHandles() {
    global.document.querySelectorAll('#pagesContainer .ewe-obj-handle').forEach(function (h) {
      h.remove();
    });
    global.document.querySelectorAll('#pagesContainer .selected').forEach(function (el) {
      el.classList.remove('selected');
    });
  }

  function getObjType(obj) {
    if (!obj) return '';
    if (obj.dataset.objType) return obj.dataset.objType;
    if (obj.classList.contains('ewe-line-box')) return 'line';
    if (obj.classList.contains('ewe-image-wrap')) return 'image';
    if (obj.classList.contains('ewe-shape-box')) return 'shape';
    if (obj.classList.contains('ewe-text-box') || obj.classList.contains('ewe-notice-box')) return 'box';
    return '';
  }

  function attachObjHandles(obj) {
    if (!obj) return;
    var type = getObjType(obj);
    var addH = function (cls, title, text, mode) {
      var h = global.document.createElement('span');
      h.className = 'ewe-obj-handle ' + cls;
      h.setAttribute('contenteditable', 'false');
      h.dataset.handleMode = mode;
      h.title = title;
      h.textContent = text;
      h.addEventListener('pointerdown', function (e) {
        startObjectDrag(e, obj, mode);
      });
      obj.appendChild(h);
    };

    addH('ewe-handle-move', 'টেনে সরান (Move)', '✥', 'move');
    addH('ewe-handle-e', 'প্রস্থ ছোট-বড় করুন', '↔', 'resize-e');
    if (type !== 'line') {
      addH('ewe-handle-s', 'উচ্চতা ছোট-বড় করুন', '↕', 'resize-s');
    }
    addH('ewe-handle-se', 'কোনা ধরে বড়-ছোট করুন', '⤡', 'resize-se');
  }

  function syncObjectContextBar(obj) {
    hideAllContextBars();
    if (!obj) return;
    var type = getObjType(obj);
    var isFloating = obj.classList.contains('ewe-floating');

    if (type === 'line') {
      var lBar = global.document.getElementById('contextLineBar');
      if (lBar) {
        lBar.hidden = false;
        var t = Number(obj.dataset.thickness || 1.5);
        var lbl = global.document.getElementById('lineThickLabel');
        if (lbl) lbl.textContent = t + 'px';
        var colInp = global.document.getElementById('inpLineColor');
        if (colInp && obj.dataset.color) colInp.value = obj.dataset.color;
        var flBtn = lBar.querySelector('[data-line="float"]');
        if (flBtn) flBtn.classList.toggle('active', isFloating);
      }
    } else if (type === 'shape') {
      var sBar = global.document.getElementById('contextShapeBar');
      if (sBar) {
        sBar.hidden = false;
        var sw = Number(obj.dataset.strokeW || 2.5);
        var sLbl = global.document.getElementById('shpThickLabel');
        if (sLbl) sLbl.textContent = sw + 'px';
        var sFl = sBar.querySelector('[data-shp="float"]');
        if (sFl) sFl.classList.toggle('active', isFloating);
      }
    } else if (type === 'image') {
      var iBar = global.document.getElementById('contextImageBar');
      if (iBar) {
        iBar.hidden = false;
        var iFl = iBar.querySelector('[data-img="float"]');
        if (iFl) iFl.classList.toggle('active', isFloating);
      }
    } else if (type === 'box') {
      var bBar = global.document.getElementById('contextBoxBar');
      if (bBar) {
        bBar.hidden = false;
        var bw = Number(obj.dataset.borderW || 1.5);
        var bLbl = global.document.getElementById('boxThickLabel');
        if (bLbl) bLbl.textContent = bw + 'px';
        var bCol = global.document.getElementById('inpBoxBorderColor');
        if (bCol && obj.dataset.borderColor) bCol.value = obj.dataset.borderColor;
        var bgCol = global.document.getElementById('inpBoxBgColor');
        if (bgCol && obj.dataset.bgColor) bgCol.value = obj.dataset.bgColor;
        var bFl = bBar.querySelector('[data-box="float"]');
        if (bFl) bFl.classList.toggle('active', isFloating);
      }
    }
  }

  function selectObject(obj) {
    removeAllHandles();
    state.activeObj = obj || null;
    state.activeImageWrap = (obj && getObjType(obj) === 'image') ? obj : null;
    state.activeShapeBox = (obj && getObjType(obj) === 'shape') ? obj : null;

    if (!obj) {
      hideAllContextBars();
      return;
    }
    obj.classList.add('selected');
    attachObjHandles(obj);
    syncObjectContextBar(obj);
  }

  function placeCaretInsideParagraph(p, body) {
    if (!p || !body) return;
    body.focus();
    var r = global.document.createRange();
    r.setStart(p, 0);
    r.collapse(true);
    var sel = global.getSelection && global.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(r);
      EWE.doc.saveSelection();
    }
  }

  function typeAfterObj(obj) {
    var body = (obj && obj.closest('.doc-page-body')) || EWE.doc.getActivePageBody();
    if (!body) return;
    var anchor = obj;
    if (obj && obj.parentElement && obj.parentElement !== body) {
      var parentBlk = obj.closest('p, div, h1, h2, h3, li');
      if (parentBlk && parentBlk.parentElement === body) {
        anchor = parentBlk;
      }
    }

    selectObject(null);

    var targetP = null;
    if (anchor && anchor.nextElementSibling && /^(P|DIV|H[1-3])$/.test(anchor.nextElementSibling.tagName) && !anchor.nextElementSibling.classList.contains('ewe-insert-obj')) {
      targetP = anchor.nextElementSibling;
    } else {
      targetP = global.document.createElement('p');
      targetP.innerHTML = '<br>';
      if (anchor && anchor.parentNode === body) {
        body.insertBefore(targetP, anchor.nextSibling);
      } else {
        body.appendChild(targetP);
      }
    }
    placeCaretInsideParagraph(targetP, body);
    EWE.doc.markDirty('Type After Element');
  }

  function insertObjAndFocusNextLine(html) {
    EWE.doc.insertHtmlAtCaret(html);
    var body = EWE.doc.getActivePageBody();
    if (body && body.classList.contains('doc-page-body')) {
      var lastP = body.lastElementChild;
      if (!lastP || lastP.classList.contains('ewe-insert-obj') || lastP.getAttribute('contenteditable') === 'false') {
        var newP = global.document.createElement('p');
        newP.innerHTML = '<br>';
        body.appendChild(newP);
        placeCaretInsideParagraph(newP, body);
      }
    }
  }

  function toggleFloatObject(obj) {
    if (!obj) return;
    var body = obj.closest('.doc-page-body');
    var scale = getEditorScale();
    if (obj.classList.contains('ewe-floating')) {
      obj.classList.remove('ewe-floating');
      obj.style.left = '0px';
      obj.style.top = '0px';
      EWE.ui.showToast('Inline পজিশনে নেওয়া হয়েছে');
    } else {
      if (body) {
        var oRect = obj.getBoundingClientRect();
        var bRect = body.getBoundingClientRect();
        var x = Math.round((oRect.left - bRect.left) / scale);
        var y = Math.round((oRect.top - bRect.top) / scale);
        obj.style.width = Math.round(oRect.width / scale) + 'px';
        obj.classList.add('ewe-floating');
        obj.style.left = Math.max(0, x) + 'px';
        obj.style.top = Math.max(0, y) + 'px';
      } else {
        obj.classList.add('ewe-floating');
      }
      EWE.ui.showToast('Free Float চালু! এখন পেজের যেকোনো জায়গায় টেনে বসান');
    }
    syncObjectContextBar(obj);
    EWE.doc.markDirty('Float Toggle');
  }

  function startObjectDrag(e, obj, mode) {
    if (!obj) return;
    e.preventDefault();
    e.stopPropagation();

    var scale = getEditorScale();
    var rect = obj.getBoundingClientRect();
    var curLeft = parseFloat(obj.style.left || '0') || 0;
    var curTop = parseFloat(obj.style.top || '0') || 0;
    var curW = Math.round(rect.width / scale) || obj.offsetWidth || 100;
    var curH = Math.round(rect.height / scale) || obj.offsetHeight || 40;

    state.dragState = {
      obj: obj,
      mode: mode,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: curLeft,
      startTop: curTop,
      startW: curW,
      startH: curH,
      scale: scale,
      objType: getObjType(obj)
    };
  }

  function onGlobalPointerMove(e) {
    var d = state.dragState;
    if (!d) return;
    e.preventDefault();

    var dx = (e.clientX - d.startX) / d.scale;
    var dy = (e.clientY - d.startY) / d.scale;
    var obj = d.obj;

    if (d.mode === 'move') {
      obj.style.left = Math.round(d.startLeft + dx) + 'px';
      obj.style.top = Math.round(d.startTop + dy) + 'px';
    } else if (d.mode === 'resize-e') {
      obj.style.width = Math.max(24, Math.round(d.startW + dx)) + 'px';
    } else if (d.mode === 'resize-s') {
      var newHs = Math.max(18, Math.round(d.startH + dy));
      if (d.objType === 'image') {
        var imgS = obj.querySelector('img');
        if (imgS) imgS.style.height = newHs + 'px';
      } else {
        obj.style.height = newHs + 'px';
      }
    } else if (d.mode === 'resize-se') {
      var nw = Math.max(24, Math.round(d.startW + dx));
      obj.style.width = nw + 'px';
      if (d.objType === 'line') {
        // Horizontal width resize for line
      } else if (d.objType === 'image') {
        var img = obj.querySelector('img');
        if (img) img.style.height = 'auto';
      } else {
        var nh = Math.max(20, Math.round(d.startH + dy));
        obj.style.height = nh + 'px';
      }
    }
  }

  function onGlobalPointerUp() {
    if (!state.dragState) return;
    state.dragState = null;
    EWE.doc.markDirty('Move/Resize Element');
    EWE.pagination.scheduleReflow();
  }

  function stepThickness(cur, delta) {
    var next = cur + (delta > 0 ? (cur < 3 ? 0.5 : 1) : (cur <= 3 ? -0.5 : -1));
    return Math.max(0.5, Math.min(12, Math.round(next * 2) / 2));
  }

  /* ========================================================================
     TABLE STUDIO
     ======================================================================== */
  function createTableHtml(rows, cols, hasHeader) {
    var html = '<table class="ewe-table" style="width:100%;border-collapse:collapse;"><tbody>';
    for (var r = 0; r < rows; r++) {
      html += '<tr>';
      for (var c = 0; c < cols; c++) {
        if (r === 0 && hasHeader) {
          html += '<th style="background:#f1f5f9;font-weight:700;text-align:left;">Header ' + (c + 1) + '</th>';
        } else {
          html += '<td>&nbsp;</td>';
        }
      }
      html += '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    return html;
  }

  function openInsertTableModal() {
    EWE.doc.saveSelection();
    var cellsHtml = '';
    for (var r = 1; r <= 6; r++) {
      for (var c = 1; c <= 6; c++) {
        cellsHtml += '<button type="button" class="btn btn-sm tbl-pick-cell" data-r="' + r + '" data-c="' + c + '" style="padding:6px;">' + r + '×' + c + '</button>';
      }
    }
    EWE.ui.openModal({
      title: '⊞ Table Studio',
      html:
        '<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;">' + cellsHtml + '</div>' +
        '<div class="modal-grid-2" style="margin-top:8px;">' +
          '<div class="field-group"><label class="field-label">Rows</label><input id="tblRows" class="form-input" type="number" min="1" max="30" value="3" /></div>' +
          '<div class="field-group"><label class="field-label">Columns</label><input id="tblCols" class="form-input" type="number" min="1" max="12" value="3" /></div>' +
        '</div>' +
        '<label class="checkbox-inline"><input id="tblHeader" type="checkbox" checked /> Include Header Row</label>',
      buttons: [
        {
          label: 'Insert Table',
          className: 'btn btn-primary',
          onClick: function () {
            var r = Math.max(1, Number(global.document.getElementById('tblRows').value) || 3);
            var c = Math.max(1, Number(global.document.getElementById('tblCols').value) || 3);
            var h = global.document.getElementById('tblHeader').checked;
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret(createTableHtml(r, c, h));
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelectorAll('.tbl-pick-cell').forEach(function (b) {
          b.addEventListener('click', function () {
            var r = Number(b.dataset.r);
            var c = Number(b.dataset.c);
            var h = body.querySelector('#tblHeader').checked;
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret(createTableHtml(r, c, h));
          });
        });
      }
    });
  }

  function handleTableAction(action) {
    var cell = state.activeCell;
    if (!cell) return;
    var row = cell.parentElement;
    var table = cell.closest('table');
    if (!row || !table) return;

    if (action === 'addRowBelow') {
      var newRow = global.document.createElement('tr');
      var colCount = row.children.length;
      for (var i = 0; i < colCount; i++) {
        var td = global.document.createElement('td');
        td.innerHTML = '&nbsp;';
        newRow.appendChild(td);
      }
      row.parentNode.insertBefore(newRow, row.nextSibling);
    } else if (action === 'addColRight') {
      var colIdx = Array.prototype.indexOf.call(row.children, cell);
      Array.prototype.slice.call(table.rows).forEach(function (tr) {
        var newTd = global.document.createElement(tr.parentElement.tagName === 'THEAD' ? 'th' : 'td');
        newTd.innerHTML = '&nbsp;';
        var ref = tr.children[colIdx + 1] || null;
        tr.insertBefore(newTd, ref);
      });
    } else if (action === 'delRow') {
      if (table.rows.length > 1) row.remove();
      else table.remove();
    } else if (action === 'delCol') {
      var cIdx = Array.prototype.indexOf.call(row.children, cell);
      Array.prototype.slice.call(table.rows).forEach(function (tr) {
        if (tr.children[cIdx]) tr.children[cIdx].remove();
      });
    } else if (action === 'mergeRight') {
      var next = cell.nextElementSibling;
      if (next) {
        cell.colSpan = (cell.colSpan || 1) + (next.colSpan || 1);
        cell.innerHTML += ' ' + next.innerHTML;
        next.remove();
      } else {
        EWE.ui.showToast('ডান পাশে মার্জ করার মতো সেল নেই');
      }
    } else if (action === 'splitCell') {
      if ((cell.colSpan || 1) > 1) {
        cell.colSpan = cell.colSpan - 1;
        var extra = global.document.createElement('td');
        extra.innerHTML = '&nbsp;';
        row.insertBefore(extra, cell.nextSibling);
      } else {
        var splitTd = global.document.createElement('td');
        splitTd.innerHTML = '&nbsp;';
        row.insertBefore(splitTd, cell.nextSibling);
      }
    } else if (action === 'cellBg') {
      EWE.ui.openModal({
        title: 'Cell Background Color',
        html: '<input id="tblCellColor" type="color" value="#f1f5f9" style="width:100%;height:44px;" />',
        buttons: [
          {
            label: 'Apply',
            className: 'btn btn-primary',
            onClick: function () {
              cell.style.backgroundColor = global.document.getElementById('tblCellColor').value;
              EWE.ui.closeModal();
              EWE.doc.markDirty('Cell Color');
            }
          }
        ]
      });
      return;
    } else if (action === 'tableProps') {
      EWE.ui.openModal({
        title: 'Table Borders, Size & Alignment',
        html:
          '<div class="modal-grid-2">' +
            '<div class="field-group"><label class="field-label">Border Width (px)</label><input id="tpBorderW" class="form-input" type="number" min="0" max="6" value="1" /></div>' +
            '<div class="field-group"><label class="field-label">Border Color</label><input id="tpBorderC" class="form-input" type="color" value="#374151" /></div>' +
            '<div class="field-group"><label class="field-label">Cell Width (%)</label><input id="tpColW" class="form-input" type="number" min="5" max="100" placeholder="Auto" /></div>' +
            '<div class="field-group"><label class="field-label">Row Height (px)</label><input id="tpRowH" class="form-input" type="number" min="20" max="300" placeholder="Auto" /></div>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">Cell Alignment</label>' +
            '<select id="tpAlign" class="form-select"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select>' +
          '</div>',
        buttons: [
          {
            label: 'Apply',
            className: 'btn btn-primary',
            onClick: function () {
              var bw = global.document.getElementById('tpBorderW').value;
              var bc = global.document.getElementById('tpBorderC').value;
              var cw = global.document.getElementById('tpColW').value;
              var rh = global.document.getElementById('tpRowH').value;
              var al = global.document.getElementById('tpAlign').value;
              table.querySelectorAll('td, th').forEach(function (cEl) {
                cEl.style.border = bw === '0' ? 'none' : (bw + 'px solid ' + bc);
              });
              cell.style.textAlign = al;
              if (cw) cell.style.width = cw + '%';
              if (rh) row.style.height = rh + 'px';
              EWE.ui.closeModal();
              EWE.doc.markDirty('Table Properties');
            }
          }
        ]
      });
      return;
    } else if (action === 'delTable') {
      table.remove();
      hideAllContextBars();
    }

    EWE.doc.markDirty('Table Edit');
    EWE.pagination.scheduleReflow();
  }

  /* ========================================================================
     IMAGE STUDIO
     ======================================================================== */
  function insertImageDataUrl(dataUrl) {
    if (!dataUrl) return;
    var html =
      '<div class="ewe-insert-obj ewe-image-wrap" contenteditable="false" data-obj-type="image" data-border-w="0" data-rot="0" data-fliph="1" data-bright="100" data-contrast="100" data-sat="100" data-hue="0" data-opacity="100" style="width:220px;left:0px;top:0px;">' +
        '<img src="' + dataUrl + '" style="width:100%;display:block;" alt="Image" />' +
      '</div><p><br></p>';
    insertObjAndFocusNextLine(html);
  }

  function pickImage(useCamera) {
    EWE.doc.saveSelection();
    var inp = global.document.getElementById(useCamera ? 'hiddenCameraInput' : 'hiddenImageInput');
    if (!inp) return;
    inp.onchange = function () {
      var file = inp.files && inp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        insertImageDataUrl(reader.result);
      };
      reader.readAsDataURL(file);
      inp.value = '';
    };
    inp.click();
  }

  function applyImageFilters(wrap) {
    var img = wrap && wrap.querySelector('img');
    if (!img) return;
    var rot = Number(wrap.dataset.rot || 0);
    var fh = Number(wrap.dataset.fliph || 1);
    var br = wrap.dataset.bright || 100;
    var ct = wrap.dataset.contrast || 100;
    var st = wrap.dataset.sat || 100;
    var hue = wrap.dataset.hue || 0;
    var op = Number(wrap.dataset.opacity || 100) / 100;
    img.style.transform = 'rotate(' + rot + 'deg) scaleX(' + fh + ')';
    img.style.filter = 'brightness(' + br + '%) contrast(' + ct + '%) saturate(' + st + '%) hue-rotate(' + hue + 'deg)';
    img.style.opacity = String(op);
  }

  function openImageStudioModal(wrap) {
    if (!wrap) return;
    var img = wrap.querySelector('img');
    var curWidth = parseInt(wrap.style.width || '220', 10) || 220;

    EWE.ui.openModal({
      title: '🖼️ Image Studio',
      html:
        '<div class="field-group"><label class="field-label">Width (px): <span id="imWVal">' + curWidth + 'px</span></label>' +
          '<input id="imWidth" type="range" min="40" max="680" value="' + Math.min(680, curWidth) + '" /></div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Brightness</label><input id="imBright" type="range" min="40" max="180" value="' + (wrap.dataset.bright || 100) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Contrast</label><input id="imContrast" type="range" min="40" max="180" value="' + (wrap.dataset.contrast || 100) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Saturation</label><input id="imSat" type="range" min="0" max="200" value="' + (wrap.dataset.sat || 100) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Hue Rotate</label><input id="imHue" type="range" min="0" max="360" value="' + (wrap.dataset.hue || 0) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Opacity</label><input id="imOp" type="range" min="15" max="100" value="' + (wrap.dataset.opacity || 100) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Frame / Border</label>' +
            '<select id="imFrame" class="form-select">' +
              '<option value="none">None</option>' +
              '<option value="thin">Thin Border</option>' +
              '<option value="frame">Photo Frame</option>' +
              '<option value="round">Rounded</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<button id="btnCropImageNow" class="btn btn-sm" type="button">✂ Crop Image</button>',
      buttons: [
        {
          label: 'Done',
          className: 'btn btn-primary',
          onClick: function () {
            EWE.ui.closeModal();
            EWE.doc.markDirty('Image Edit');
            EWE.pagination.scheduleReflow();
          }
        }
      ],
      onMount: function (body) {
        var sync = function () {
          wrap.style.width = body.querySelector('#imWidth').value + 'px';
          body.querySelector('#imWVal').textContent = wrap.style.width;
          wrap.dataset.bright = body.querySelector('#imBright').value;
          wrap.dataset.contrast = body.querySelector('#imContrast').value;
          wrap.dataset.sat = body.querySelector('#imSat').value;
          wrap.dataset.hue = body.querySelector('#imHue').value;
          wrap.dataset.opacity = body.querySelector('#imOp').value;
          applyImageFilters(wrap);
        };
        ['#imWidth', '#imBright', '#imContrast', '#imSat', '#imHue', '#imOp'].forEach(function (sel) {
          body.querySelector(sel).addEventListener('input', sync);
        });
        body.querySelector('#imFrame').addEventListener('change', function (e) {
          var v = e.target.value;
          img.style.border = v === 'thin' ? '2px solid #111827' : (v === 'frame' ? '6px solid #e2e8f0' : 'none');
          img.style.boxShadow = v === 'frame' ? '0 3px 10px rgba(0,0,0,0.25)' : 'none';
          img.style.borderRadius = v === 'round' ? '12px' : '0';
        });
        body.querySelector('#btnCropImageNow').addEventListener('click', function () {
          openCropModal(img, wrap);
        });
      }
    });
  }

  function openCropModal(imgEl, wrap) {
    var source = new Image();
    source.onload = function () {
      EWE.ui.openModal({
        title: '✂ Crop Image (%)',
        html:
          '<div class="modal-grid-2">' +
            '<div class="field-group"><label class="field-label">Top Cut %</label><input id="crTop" class="form-input" type="number" min="0" max="45" value="0" /></div>' +
            '<div class="field-group"><label class="field-label">Bottom Cut %</label><input id="crBot" class="form-input" type="number" min="0" max="45" value="0" /></div>' +
            '<div class="field-group"><label class="field-label">Left Cut %</label><input id="crLeft" class="form-input" type="number" min="0" max="45" value="0" /></div>' +
            '<div class="field-group"><label class="field-label">Right Cut %</label><input id="crRight" class="form-input" type="number" min="0" max="45" value="0" /></div>' +
          '</div>',
        buttons: [
          {
            label: 'Apply Crop',
            className: 'btn btn-primary',
            onClick: function () {
              var t = Number(global.document.getElementById('crTop').value || 0) / 100;
              var b = Number(global.document.getElementById('crBot').value || 0) / 100;
              var l = Number(global.document.getElementById('crLeft').value || 0) / 100;
              var r = Number(global.document.getElementById('crRight').value || 0) / 100;
              var sx = source.width * l;
              var sy = source.height * t;
              var sw = Math.max(20, source.width * (1 - l - r));
              var sh = Math.max(20, source.height * (1 - t - b));
              var cv = global.document.createElement('canvas');
              cv.width = sw;
              cv.height = sh;
              cv.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
              imgEl.src = cv.toDataURL('image/png');
              EWE.ui.closeModal();
              EWE.doc.markDirty('Crop Image');
            }
          },
          { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
        ]
      });
    };
    source.src = imgEl.src;
  }

  function handleImageAction(action) {
    var wrap = state.activeImageWrap || state.activeObj;
    if (!wrap) return;
    if (action === 'typeAfter') {
      typeAfterObj(wrap);
      return;
    }
    var img = wrap.querySelector('img');
    if (action === 'studio') {
      openImageStudioModal(wrap);
    } else if (action === 'thin' || action === 'thick') {
      var curB = Number(wrap.dataset.borderW || 0);
      var nextB = action === 'thick' ? Math.min(12, curB + 1) : Math.max(0, curB - 1);
      wrap.dataset.borderW = String(nextB);
      if (img) img.style.border = nextB > 0 ? (nextB + 'px solid #111827') : 'none';
      EWE.doc.markDirty('Image Border');
      EWE.ui.showToast('ছবির বর্ডার: ' + nextB + 'px');
    } else if (action === 'rotate') {
      wrap.dataset.rot = String((Number(wrap.dataset.rot || 0) + 90) % 360);
      applyImageFilters(wrap);
      EWE.doc.markDirty('Rotate Image');
    } else if (action === 'flipH') {
      wrap.dataset.fliph = String(Number(wrap.dataset.fliph || 1) * -1);
      applyImageFilters(wrap);
      EWE.doc.markDirty('Flip Image');
    } else if (action === 'float') {
      toggleFloatObject(wrap);
    } else if (action === 'wrap') {
      EWE.ui.openModal({
        title: 'Text Wrapping & Position',
        html:
          '<div class="modal-grid-2">' +
            '<button class="btn wrap-opt" data-w="inline" type="button">Inline</button>' +
            '<button class="btn wrap-opt" data-w="center" type="button">Center Block</button>' +
            '<button class="btn wrap-opt" data-w="left" type="button">Float Left</button>' +
            '<button class="btn wrap-opt" data-w="right" type="button">Float Right</button>' +
          '</div>',
        buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
        onMount: function (body) {
          body.querySelectorAll('.wrap-opt').forEach(function (b) {
            b.addEventListener('click', function () {
              var w = b.dataset.w;
              wrap.classList.remove('ewe-floating');
              wrap.style.left = '0px';
              wrap.style.top = '0px';
              wrap.style.float = w === 'left' || w === 'right' ? w : 'none';
              wrap.style.display = w === 'center' ? 'block' : 'inline-block';
              wrap.style.margin = w === 'center' ? '8px auto' : (w === 'left' ? '4px 12px 4px 0' : (w === 'right' ? '4px 0 4px 12px' : '4px'));
              EWE.ui.closeModal();
              EWE.doc.markDirty('Wrap Image');
            });
          });
        }
      });
    } else if (action === 'overlayText') {
      var existing = wrap.querySelector('.ewe-image-overlay-text');
      if (!existing) {
        existing = global.document.createElement('div');
        existing.className = 'ewe-image-overlay-text';
        existing.contentEditable = 'true';
        existing.textContent = 'ছবির ওপর লেখা';
        wrap.appendChild(existing);
      }
      existing.focus();
      EWE.doc.markDirty('Text On Image');
    } else if (action === 'delete') {
      wrap.remove();
      selectObject(null);
      EWE.doc.markDirty('Delete Image');
    }
  }

  /* ========================================================================
     SHAPES, FREEHAND DRAWING & SIGNATURE PAD
     ======================================================================== */
  function buildShapeSvg(type, fill, stroke, strokeW) {
    var s = stroke || '#1e293b';
    var f = fill || '#dbeafe';
    var sw = strokeW || 2.5;
    var ve = ' vector-effect="non-scaling-stroke"';
    if (type === 'line') return '<svg viewBox="0 0 140 24" preserveAspectRatio="none"><line x1="2" y1="12" x2="138" y2="12" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'rect') return '<svg viewBox="0 0 110 70" preserveAspectRatio="none"><rect x="3" y="3" width="104" height="64" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'circle') return '<svg viewBox="0 0 80 80" preserveAspectRatio="none"><circle cx="40" cy="40" r="36" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'oval') return '<svg viewBox="0 0 120 72" preserveAspectRatio="none"><ellipse cx="60" cy="36" rx="56" ry="32" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'triangle') return '<svg viewBox="0 0 90 80" preserveAspectRatio="none"><polygon points="45,4 86,76 4,76" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'diamond') return '<svg viewBox="0 0 90 90" preserveAspectRatio="none"><polygon points="45,4 86,45 45,86 4,45" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'star') return '<svg viewBox="0 0 24 24" preserveAspectRatio="none"><polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'arrow') return '<svg viewBox="0 0 120 44" preserveAspectRatio="none"><polygon points="4,15 82,15 82,5 115,22 82,39 82,29 4,29" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    if (type === 'heart') return '<svg viewBox="0 0 24 24" preserveAspectRatio="none"><path d="M12 21s-7-4.4-9.5-9C.5 8 3 4 7 4c2.2 0 4 1.3 5 3 1-1.7 2.8-3 5-3 4 0 6.5 4 4.5 8-2.5 4.6-9.5 9-9.5 9z" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
    return '<svg viewBox="0 0 24 24" preserveAspectRatio="none"><circle cx="12" cy="12" r="10" fill="' + f + '" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/><polyline points="7,12.5 10.5,16 17,9" fill="none" stroke="' + s + '" stroke-width="' + sw + '"' + ve + '/></svg>';
  }

  function openShapesModal() {
    EWE.doc.saveSelection();
    var shapes = [
      ['line', 'Line', 120, 22], ['rect', 'Rectangle', 110, 70], ['circle', 'Circle', 80, 80], ['oval', 'Oval', 120, 72],
      ['triangle', 'Triangle', 90, 80], ['diamond', 'Diamond', 90, 90], ['star', 'Star', 84, 84], ['arrow', 'Arrow', 120, 44],
      ['heart', 'Heart', 80, 76], ['check', 'Check Badge', 70, 70]
    ];
    var btns = shapes.map(function (item) {
      return '<button type="button" class="btn btn-sm shp-pick" data-shp="' + item[0] + '" data-w="' + item[2] + '" data-h="' + item[3] + '">' + item[1] + '</button>';
    }).join('');

    EWE.ui.openModal({
      title: '⬠ Shapes & Symbols',
      html:
        '<div class="modal-grid-2" style="margin-bottom:8px;">' +
          '<div class="field-group"><label class="field-label">Fill Color</label><input id="shpFill" type="color" value="#dbeafe" /></div>' +
          '<div class="field-group"><label class="field-label">Stroke Color</label><input id="shpStroke" type="color" value="#1e293b" /></div>' +
        '</div>' +
        '<div class="field-group" style="margin-bottom:8px;"><label class="field-label">Border Thickness (px)</label><input id="shpThick" class="form-input" type="number" min="0.5" max="12" step="0.5" value="2" /></div>' +
        '<div class="modal-grid-2">' + btns + '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.shp-pick').forEach(function (b) {
          b.addEventListener('click', function () {
            var fill = body.querySelector('#shpFill').value;
            var stroke = body.querySelector('#shpStroke').value;
            var sw = Number(body.querySelector('#shpThick').value) || 2;
            var svg = buildShapeSvg(b.dataset.shp, fill, stroke, sw);
            var w = b.dataset.w || 100;
            var h = b.dataset.h || 70;
            EWE.ui.closeModal();
            insertObjAndFocusNextLine(
              '<span class="ewe-insert-obj ewe-shape-box" contenteditable="false" data-obj-type="shape" data-rot="0" data-stroke-w="' + sw + '" data-fill="' + fill + '" data-stroke="' + stroke + '" style="width:' + w + 'px;height:' + h + 'px;left:0px;top:0px;">' + svg + '</span>&nbsp;'
            );
          });
        });
      }
    });
  }

  function applyShapeStrokeWidth(box, sw) {
    box.dataset.strokeW = String(sw);
    box.querySelectorAll('svg *').forEach(function (el) {
      el.setAttribute('stroke-width', String(sw));
      el.setAttribute('vector-effect', 'non-scaling-stroke');
    });
    var lbl = global.document.getElementById('shpThickLabel');
    if (lbl) lbl.textContent = sw + 'px';
  }

  function handleShapeAction(act) {
    var box = state.activeShapeBox || state.activeObj;
    if (!box) return;
    if (act === 'typeAfter') {
      typeAfterObj(box);
      return;
    }
    if (act === 'thin' || act === 'thick') {
      var cur = Number(box.dataset.strokeW || 2.5);
      var next = stepThickness(cur, act === 'thick' ? 1 : -1);
      applyShapeStrokeWidth(box, next);
      EWE.doc.markDirty('Shape Thickness');
    } else if (act === 'rotate') {
      var nextRot = (Number(box.dataset.rot || 0) + 15) % 360;
      box.dataset.rot = String(nextRot);
      box.style.transform = 'rotate(' + nextRot + 'deg)';
      EWE.doc.markDirty('Rotate Shape');
    } else if (act === 'float') {
      toggleFloatObject(box);
    } else if (act === 'duplicate') {
      var clone = box.cloneNode(true);
      clone.classList.remove('selected');
      clone.querySelectorAll('.ewe-obj-handle').forEach(function (h) { h.remove(); });
      clone.style.left = (parseFloat(box.style.left || '0') + 16) + 'px';
      clone.style.top = (parseFloat(box.style.top || '0') + 16) + 'px';
      box.parentNode.insertBefore(clone, box.nextSibling);
      selectObject(clone);
      EWE.doc.markDirty('Duplicate Shape');
    } else if (act === 'delete') {
      box.remove();
      selectObject(null);
      EWE.doc.markDirty('Delete Shape');
    } else if (act === 'edit') {
      var curFill = box.dataset.fill || '#dbeafe';
      var curStroke = box.dataset.stroke || '#1e293b';
      EWE.ui.openModal({
        title: 'Shape Color & Fill',
        html:
          '<div class="modal-grid-2">' +
            '<div class="field-group"><label class="field-label">Fill Color</label><input id="shEdFill" type="color" value="' + curFill + '" /></div>' +
            '<div class="field-group"><label class="field-label">Border Color</label><input id="shEdStroke" type="color" value="' + curStroke + '" /></div>' +
          '</div>' +
          '<label class="checkbox-inline"><input id="shEdNoFill" type="checkbox" /> Transparent Fill (খালি ভেতর)</label>',
        buttons: [
          {
            label: 'Apply',
            className: 'btn btn-primary',
            onClick: function () {
              var noFill = global.document.getElementById('shEdNoFill').checked;
              var f = noFill ? 'none' : global.document.getElementById('shEdFill').value;
              var s = global.document.getElementById('shEdStroke').value;
              box.dataset.fill = f;
              box.dataset.stroke = s;
              box.querySelectorAll('svg *').forEach(function (el) {
                if (el.getAttribute('fill') !== 'none') el.setAttribute('fill', f);
                el.setAttribute('stroke', s);
              });
              EWE.ui.closeModal();
              EWE.doc.markDirty('Shape Color');
            }
          }
        ]
      });
    }
  }

  /* ========================================================================
     INTERACTIVE LINE STUDIO (Uses clean inline-block <span> + Type After!)
     ======================================================================== */
  function buildLineHtml(widthCss, thicknessPx, lineStyle, colorHex) {
    var t = thicknessPx || 1.5;
    var st = lineStyle || 'solid';
    var col = colorHex || '#111827';
    return (
      '<span class="ewe-insert-obj ewe-line-box" contenteditable="false" data-obj-type="line" ' +
      'data-thickness="' + t + '" data-line-style="' + st + '" data-color="' + col + '" data-rot="0" ' +
      'style="width:' + widthCss + ';left:0px;top:0px;">' +
        '<span class="ewe-line-bar" style="display:block;border-top:' + t + 'px ' + st + ' ' + col + ';"></span>' +
      '</span>'
    );
  }

  function applyLineStyle(lineBox) {
    var t = Number(lineBox.dataset.thickness || 1.5);
    var st = lineBox.dataset.lineStyle || 'solid';
    var col = lineBox.dataset.color || '#111827';
    var bar = lineBox.querySelector('.ewe-line-bar');
    if (bar) {
      bar.style.display = 'block';
      bar.style.borderTop = t + 'px ' + st + ' ' + col;
    }
    var lbl = global.document.getElementById('lineThickLabel');
    if (lbl) lbl.textContent = t + 'px';
  }

  function openLineModal() {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: '― লাইন বসান (টেনে মুভ ও বড়-ছোট করা যাবে)',
      html:
        '<div class="modal-grid-2" style="margin-bottom:8px;">' +
          '<div class="field-group"><label class="field-label">চিকন / মোটা (px)</label><input id="lnThickInp" class="form-input" type="number" min="0.5" max="12" step="0.5" value="1.5" /></div>' +
          '<div class="field-group"><label class="field-label">রঙ</label><input id="lnColorInp" class="form-input" type="color" value="#111827" style="height:36px;padding:2px;" /></div>' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<button class="btn ln-opt" data-w="80px" data-st="solid" type="button">ছোট লাইন (80px)</button>' +
          '<button class="btn ln-opt" data-w="160px" data-st="solid" type="button">মাঝারি লাইন (160px)</button>' +
          '<button class="btn ln-opt" data-w="100%" data-st="solid" type="button">সম্পূর্ণ প্রস্থ (100%)</button>' +
          '<button class="btn ln-opt" data-w="140px" data-st="dashed" type="button">ড্যাশ লাইন (---)</button>' +
          '<button class="btn ln-opt" data-w="100%" data-st="double" type="button" style="grid-column:1/-1;">ডাবল লাইন (═══)</button>' +
        '</div>',
      buttons: [{ label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.ln-opt').forEach(function (b) {
          b.addEventListener('click', function () {
            var t = Number(body.querySelector('#lnThickInp').value) || 1.5;
            var st = b.dataset.st || 'solid';
            if (st === 'double' && t < 3) t = 3;
            var col = body.querySelector('#lnColorInp').value || '#111827';
            var w = b.dataset.w;
            EWE.ui.closeModal();
            insertObjAndFocusNextLine(buildLineHtml(w, t, st, col) + '<p><br></p>');
          });
        });
      }
    });
  }

  function handleLineAction(act) {
    var box = state.activeObj;
    if (!box || getObjType(box) !== 'line') return;
    if (act === 'typeAfter') {
      typeAfterObj(box);
      return;
    }
    if (act === 'thin' || act === 'thick') {
      var cur = Number(box.dataset.thickness || 1.5);
      box.dataset.thickness = String(stepThickness(cur, act === 'thick' ? 1 : -1));
      applyLineStyle(box);
      EWE.doc.markDirty('Line Thickness');
    } else if (act === 'style') {
      var order = ['solid', 'dashed', 'dotted', 'double'];
      var curSt = box.dataset.lineStyle || 'solid';
      var nextSt = order[(order.indexOf(curSt) + 1) % order.length];
      box.dataset.lineStyle = nextSt;
      if (nextSt === 'double' && Number(box.dataset.thickness || 1.5) < 3) {
        box.dataset.thickness = '3';
      }
      applyLineStyle(box);
      EWE.doc.markDirty('Line Style');
      EWE.ui.showToast('লাইন স্টাইল: ' + nextSt);
    } else if (act === 'rotate') {
      var rot = (Number(box.dataset.rot || 0) + 15) % 360;
      box.dataset.rot = String(rot);
      box.style.transform = 'rotate(' + rot + 'deg)';
      EWE.doc.markDirty('Rotate Line');
    } else if (act === 'float') {
      toggleFloatObject(box);
    } else if (act === 'dup') {
      var clone = box.cloneNode(true);
      clone.classList.remove('selected');
      clone.querySelectorAll('.ewe-obj-handle').forEach(function (h) { h.remove(); });
      clone.style.left = (parseFloat(box.style.left || '0') + 12) + 'px';
      clone.style.top = (parseFloat(box.style.top || '0') + 12) + 'px';
      box.parentNode.insertBefore(clone, box.nextSibling);
      selectObject(clone);
      EWE.doc.markDirty('Duplicate Line');
    } else if (act === 'del') {
      box.remove();
      selectObject(null);
      EWE.doc.markDirty('Delete Line');
    }
  }

  /* ========================================================================
     INTERACTIVE TEXTBOX & NOTICE BOX
     ======================================================================== */
  function applyBoxStyle(box) {
    var bw = Number(box.dataset.borderW || 1.5);
    var bc = box.dataset.borderColor || '#334155';
    var bg = box.dataset.bgColor || '#ffffff';
    box.style.border = bw <= 0 ? '1px dashed rgba(148,163,184,0.35)' : (bw + 'px solid ' + bc);
    box.style.backgroundColor = bg;
    var lbl = global.document.getElementById('boxThickLabel');
    if (lbl) lbl.textContent = bw + 'px';
  }

  function handleBoxAction(act) {
    var box = state.activeObj;
    if (!box || getObjType(box) !== 'box') return;
    if (act === 'typeAfter') {
      typeAfterObj(box);
      return;
    }
    if (act === 'thin' || act === 'thick') {
      var cur = Number(box.dataset.borderW || 1.5);
      var next = act === 'thick' ? Math.min(12, cur + 0.5) : Math.max(0, cur - 0.5);
      box.dataset.borderW = String(Math.round(next * 2) / 2);
      applyBoxStyle(box);
      EWE.doc.markDirty('Box Border');
    } else if (act === 'float') {
      toggleFloatObject(box);
    } else if (act === 'dup') {
      var clone = box.cloneNode(true);
      clone.classList.remove('selected');
      clone.querySelectorAll('.ewe-obj-handle').forEach(function (h) { h.remove(); });
      clone.style.left = (parseFloat(box.style.left || '0') + 14) + 'px';
      clone.style.top = (parseFloat(box.style.top || '0') + 14) + 'px';
      box.parentNode.insertBefore(clone, box.nextSibling);
      selectObject(clone);
      EWE.doc.markDirty('Duplicate Box');
    } else if (act === 'del') {
      box.remove();
      selectObject(null);
      EWE.doc.markDirty('Delete Box');
    }
  }

  function openDrawingPad(isSignature) {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: isSignature ? '✒️ Signature Pad' : '✏️ Freehand Drawing',
      html:
        '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">' +
          '<label class="field-label">Pen: <input id="padColor" type="color" value="#111827" /></label>' +
          '<label class="field-label">Size: <input id="padSize" type="range" min="1" max="14" value="' + (isSignature ? 3 : 4) + '" /></label>' +
          '<button id="btnPadClear" class="btn btn-sm" type="button">Clear</button>' +
        '</div>' +
        '<canvas id="padCanvas" width="420" height="200" style="width:100%;background:#ffffff;border:1px solid #475569;border-radius:6px;touch-action:none;"></canvas>',
      buttons: [
        {
          label: 'Insert into Document',
          className: 'btn btn-primary',
          onClick: function () {
            var cv = global.document.getElementById('padCanvas');
            var url = cv.toDataURL('image/png');
            EWE.ui.closeModal();
            insertImageDataUrl(url);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        var cv = body.querySelector('#padCanvas');
        var ctx = cv.getContext('2d');
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        var drawing = false;
        var getPt = function (ev) {
          var rect = cv.getBoundingClientRect();
          return {
            x: (ev.clientX - rect.left) * (cv.width / rect.width),
            y: (ev.clientY - rect.top) * (cv.height / rect.height)
          };
        };
        cv.addEventListener('pointerdown', function (e) {
          drawing = true;
          var pt = getPt(e);
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.strokeStyle = body.querySelector('#padColor').value;
          ctx.lineWidth = Number(body.querySelector('#padSize').value || 3);
        });
        cv.addEventListener('pointermove', function (e) {
          if (!drawing) return;
          var pt = getPt(e);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
        });
        global.addEventListener('pointerup', function () { drawing = false; });
        body.querySelector('#btnPadClear').addEventListener('click', function () {
          ctx.clearRect(0, 0, cv.width, cv.height);
        });
      }
    });
  }

  function openDateModal() {
    EWE.doc.saveSelection();
    var now = new Date();
    var bnMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
    var bnD = EWE.avro ? EWE.avro.toBanglaDigits(now.getDate()) : now.getDate();
    var bnY = EWE.avro ? EWE.avro.toBanglaDigits(now.getFullYear()) : now.getFullYear();
    var bnFull = bnD + ' ' + bnMonths[now.getMonth()] + ' ' + bnY + ' খ্রি.';
    var bnShort = (EWE.avro ? EWE.avro.toBanglaDigits(now.toLocaleDateString('en-GB')) : now.toLocaleDateString('en-GB'));
    var enFull = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    var enShort = now.toLocaleDateString('en-GB');

    EWE.ui.openModal({
      title: '📅 তারিখ বসান (Date)',
      html:
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<button class="btn dt-opt" type="button" data-d="' + bnFull + '">' + bnFull + '</button>' +
          '<button class="btn dt-opt" type="button" data-d="' + bnShort + '">' + bnShort + '</button>' +
          '<button class="btn dt-opt" type="button" data-d="' + enFull + '">' + enFull + '</button>' +
          '<button class="btn dt-opt" type="button" data-d="' + enShort + '">' + enShort + '</button>' +
        '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.dt-opt').forEach(function (b) {
          b.addEventListener('click', function () {
            var d = b.dataset.d;
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret(d + ' ');
          });
        });
      }
    });
  }

  function openLinkModal() {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: '🔗 Insert Web Link',
      html:
        '<div class="field-group"><label class="field-label">Display Text</label><input id="lnkText" class="form-input" type="text" placeholder="Website Name" /></div>' +
        '<div class="field-group"><label class="field-label">URL</label><input id="lnkUrl" class="form-input" type="url" value="https://" /></div>',
      buttons: [
        {
          label: 'Insert Link',
          className: 'btn btn-primary',
          onClick: function () {
            var txt = global.document.getElementById('lnkText').value.trim() || 'Link';
            var url = global.document.getElementById('lnkUrl').value.trim() || '#';
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret('<a href="' + url.replace(/"/g, '&quot;') + '" target="_blank" style="color:#2563eb;text-decoration:underline;">' + txt.replace(/</g, '&lt;') + '</a>&nbsp;');
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function bindSelectionDetection() {
    var container = global.document.getElementById('pagesContainer');
    if (!container) return;

    container.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.ewe-obj-handle')) return;
      var obj = e.target.closest('.ewe-insert-obj, .ewe-image-wrap, .ewe-shape-box, .ewe-notice-box');
      if (obj && obj.classList.contains('selected')) {
        var tp = getObjType(obj);
        if (tp === 'line' || tp === 'shape' || tp === 'image') {
          startObjectDrag(e, obj, 'move');
        }
      }
    });

    container.addEventListener('click', function (e) {
      if (e.target.closest('.ewe-obj-handle')) return;
      var obj = e.target.closest('.ewe-insert-obj, .ewe-image-wrap, .ewe-shape-box, .ewe-notice-box');
      var td = e.target.closest('td, th');

      if (obj) {
        selectObject(obj);
        return;
      }

      selectObject(null);
      if (td) {
        state.activeCell = td;
        global.document.getElementById('contextTableBar').hidden = false;
      }

      // If user tapped on empty space of doc-page-body below a non-editable line/object,
      // ensure there's an editable <p><br></p> at the bottom and place cursor there!
      var body = e.target.closest('.doc-page-body');
      if (body && body.contentEditable === 'true') {
        var lastChild = body.lastElementChild;
        if (!lastChild || lastChild.classList.contains('ewe-insert-obj') || lastChild.getAttribute('contenteditable') === 'false') {
          var newP = global.document.createElement('p');
          newP.innerHTML = '<br>';
          body.appendChild(newP);
          placeCaretInsideParagraph(newP, body);
        } else if (e.target === body) {
          var lastRect = lastChild.getBoundingClientRect();
          if (e.clientY > lastRect.bottom + 4) {
            placeCaretInsideParagraph(lastChild, body);
          }
        }
      }
    });

    global.addEventListener('pointermove', onGlobalPointerMove, { passive: false });
    global.addEventListener('pointerup', onGlobalPointerUp);
    global.addEventListener('pointercancel', onGlobalPointerUp);
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    bindSelectionDetection();

    byId('btnInsertTable').addEventListener('click', openInsertTableModal);
    byId('btnInsertImage').addEventListener('click', function () { pickImage(false); });
    byId('btnCameraImage').addEventListener('click', function () { pickImage(true); });
    byId('btnInsertFromPaint').addEventListener('click', function () { EWE.app.switchView('paint-studio'); });
    byId('btnInsertOcr').addEventListener('click', function () { EWE.app.switchView('ocr'); });
    byId('btnInsertShape').addEventListener('click', openShapesModal);
    byId('btnOpenFreehand').addEventListener('click', function () { openDrawingPad(false); });
    byId('btnInsertSignature').addEventListener('click', function () { openDrawingPad(true); });

    byId('btnInsertTextBox').addEventListener('click', function () {
      insertObjAndFocusNextLine(
        '<div class="ewe-insert-obj ewe-text-box" contenteditable="false" data-obj-type="box" data-border-w="1.5" data-border-color="#334155" data-bg-color="#ffffff" style="width:220px;left:0px;top:0px;">' +
          '<div class="ewe-box-content" contenteditable="true" style="outline:none;min-height:24px;">টেক্সট বক্সে লিখুন...</div>' +
        '</div><p><br></p>'
      );
    });
    byId('btnInsertLine').addEventListener('click', openLineModal);
    byId('btnInsertNoticeBox').addEventListener('click', function () {
      insertObjAndFocusNextLine(
        '<div class="ewe-insert-obj ewe-notice-box" contenteditable="false" data-obj-type="box" data-border-w="1.5" data-border-color="#1e293b" data-bg-color="#f8fafc" style="width:100%;left:0px;top:0px;">' +
          '<div class="ewe-box-content" contenteditable="true" style="outline:none;min-height:24px;"><strong>বিজ্ঞপ্তি / নোটিশ:</strong><br/>এখানে বিস্তারিত লিখুন...</div>' +
        '</div><p><br></p>'
      );
    });
    byId('btnInsertDate').addEventListener('click', openDateModal);
    byId('btnInsertLink').addEventListener('click', openLinkModal);

    byId('btnInsertPageBreak').addEventListener('click', function () {
      EWE.doc.insertHtmlAtCaret('<div class="ewe-page-break-marker" contenteditable="false">--- Page Break ---</div><p><br></p>');
      if (EWE.pagination.getMode() === 'print') EWE.pagination.renderDocument(false);
    });
    byId('btnInsertSectionBreak').addEventListener('click', function () {
      EWE.doc.insertHtmlAtCaret('<div class="ewe-page-break-marker ewe-section-break" contenteditable="false">=== Section Break ===</div><p><br></p>');
      if (EWE.pagination.getMode() === 'print') EWE.pagination.renderDocument(false);
    });
    byId('btnInsertColBreak').addEventListener('click', function () {
      EWE.doc.insertHtmlAtCaret('<div style="break-before:column;-webkit-column-break-before:always;"></div><p><br></p>');
    });

    byId('contextTableBar').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tbl]');
      if (btn) handleTableAction(btn.dataset.tbl);
    });
    byId('contextImageBar').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-img]');
      if (btn) handleImageAction(btn.dataset.img);
    });
    byId('contextShapeBar').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-shp]');
      if (btn) handleShapeAction(btn.dataset.shp);
    });

    if (byId('contextLineBar')) {
      byId('contextLineBar').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-line]');
        if (btn) handleLineAction(btn.dataset.line);
      });
    }
    if (byId('inpLineColor')) {
      byId('inpLineColor').addEventListener('input', function (e) {
        if (state.activeObj && getObjType(state.activeObj) === 'line') {
          state.activeObj.dataset.color = e.target.value;
          applyLineStyle(state.activeObj);
          EWE.doc.markDirty('Line Color');
        }
      });
    }

    if (byId('contextBoxBar')) {
      byId('contextBoxBar').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-box]');
        if (btn) handleBoxAction(btn.dataset.box);
      });
    }
    if (byId('inpBoxBorderColor')) {
      byId('inpBoxBorderColor').addEventListener('input', function (e) {
        if (state.activeObj && getObjType(state.activeObj) === 'box') {
          state.activeObj.dataset.borderColor = e.target.value;
          applyBoxStyle(state.activeObj);
          EWE.doc.markDirty('Box Border Color');
        }
      });
    }
    if (byId('inpBoxBgColor')) {
      byId('inpBoxBgColor').addEventListener('input', function (e) {
        if (state.activeObj && getObjType(state.activeObj) === 'box') {
          state.activeObj.dataset.bgColor = e.target.value;
          applyBoxStyle(state.activeObj);
          EWE.doc.markDirty('Box BG Color');
        }
      });
    }
  }

  EWE.insertTools = {
    init: init,
    insertImageDataUrl: insertImageDataUrl,
    selectObject: selectObject
  };
})(window);
