/* ==========================================================================
   EASY WORD EDITOR - Table Studio, Image Studio, Shapes, Drawing & Elements
   Shared Namespace: window.EWE.insertTools
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    activeCell: null,
    activeImageWrap: null,
    activeShapeBox: null
  };

  function hideAllContextBars() {
    ['contextTableBar', 'contextImageBar', 'contextShapeBar'].forEach(function (id) {
      var el = global.document.getElementById(id);
      if (el) el.hidden = true;
    });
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
     IMAGE STUDIO (Insert, Resize, Crop, Filters, Frame, Wrap, Overlay Text)
     ======================================================================== */
  function insertImageDataUrl(dataUrl) {
    if (!dataUrl) return;
    var html =
      '<div class="ewe-image-wrap" contenteditable="false" data-rot="0" data-fliph="1" data-bright="100" data-contrast="100" data-sat="100" data-hue="0" data-opacity="100" style="width:65%;">' +
        '<img src="' + dataUrl + '" style="width:100%;display:block;" alt="Image" />' +
      '</div><p><br></p>';
    EWE.doc.insertHtmlAtCaret(html);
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
    var curWidth = parseInt(wrap.style.width || '65', 10) || 65;

    EWE.ui.openModal({
      title: '🖼️ Image Studio',
      html:
        '<div class="field-group"><label class="field-label">Width (%): <span id="imWVal">' + curWidth + '%</span></label>' +
          '<input id="imWidth" type="range" min="15" max="100" value="' + curWidth + '" /></div>' +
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
        '<button id="btnCropImageNow" class="btn btn-sm" type="button">✂ Crop Image (Square/Center/Custom)</button>',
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
          wrap.style.width = body.querySelector('#imWidth').value + '%';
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
    var wrap = state.activeImageWrap;
    if (!wrap) return;
    if (action === 'studio') {
      openImageStudioModal(wrap);
    } else if (action === 'rotate') {
      wrap.dataset.rot = String((Number(wrap.dataset.rot || 0) + 90) % 360);
      applyImageFilters(wrap);
      EWE.doc.markDirty('Rotate Image');
    } else if (action === 'flipH') {
      wrap.dataset.fliph = String(Number(wrap.dataset.fliph || 1) * -1);
      applyImageFilters(wrap);
      EWE.doc.markDirty('Flip Image');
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
      hideAllContextBars();
      EWE.doc.markDirty('Delete Image');
    }
  }

  /* ========================================================================
     SHAPES, FREEHAND DRAWING & SIGNATURE PAD
     ======================================================================== */
  function buildShapeSvg(type, fill, stroke) {
    var s = stroke || '#1e293b';
    var f = fill || '#dbeafe';
    if (type === 'line') return '<svg width="140" height="24" viewBox="0 0 140 24"><line x1="4" y1="12" x2="136" y2="12" stroke="' + s + '" stroke-width="3"/></svg>';
    if (type === 'rect') return '<svg width="110" height="70" viewBox="0 0 110 70"><rect x="4" y="4" width="102" height="62" fill="' + f + '" stroke="' + s + '" stroke-width="2.5"/></svg>';
    if (type === 'circle') return '<svg width="80" height="80" viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" fill="' + f + '" stroke="' + s + '" stroke-width="2.5"/></svg>';
    if (type === 'oval') return '<svg width="120" height="72" viewBox="0 0 120 72"><ellipse cx="60" cy="36" rx="54" ry="30" fill="' + f + '" stroke="' + s + '" stroke-width="2.5"/></svg>';
    if (type === 'triangle') return '<svg width="90" height="80" viewBox="0 0 90 80"><polygon points="45,5 85,74 5,74" fill="' + f + '" stroke="' + s + '" stroke-width="2.5"/></svg>';
    if (type === 'diamond') return '<svg width="90" height="90" viewBox="0 0 90 90"><polygon points="45,5 85,45 45,85 5,45" fill="' + f + '" stroke="' + s + '" stroke-width="2.5"/></svg>';
    if (type === 'star') return '<svg width="84" height="84" viewBox="0 0 24 24"><polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9" fill="' + f + '" stroke="' + s + '" stroke-width="1.5"/></svg>';
    if (type === 'arrow') return '<svg width="120" height="44" viewBox="0 0 120 44"><polygon points="4,15 82,15 82,5 115,22 82,39 82,29 4,29" fill="' + f + '" stroke="' + s + '" stroke-width="2"/></svg>';
    if (type === 'heart') return '<svg width="80" height="76" viewBox="0 0 24 24"><path d="M12 21s-7-4.4-9.5-9C.5 8 3 4 7 4c2.2 0 4 1.3 5 3 1-1.7 2.8-3 5-3 4 0 6.5 4 4.5 8-2.5 4.6-9.5 9-9.5 9z" fill="' + f + '" stroke="' + s + '" stroke-width="1.5"/></svg>';
    return '<svg width="70" height="70" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="' + f + '" stroke="' + s + '" stroke-width="2"/><polyline points="7,12.5 10.5,16 17,9" fill="none" stroke="' + s + '" stroke-width="2.2"/></svg>';
  }

  function openShapesModal() {
    EWE.doc.saveSelection();
    var shapes = [
      ['line', 'Line'], ['rect', 'Rectangle'], ['circle', 'Circle'], ['oval', 'Oval'],
      ['triangle', 'Triangle'], ['diamond', 'Diamond'], ['star', 'Star'], ['arrow', 'Arrow'],
      ['heart', 'Heart'], ['check', 'Check Badge']
    ];
    var btns = shapes.map(function (item) {
      return '<button type="button" class="btn btn-sm shp-pick" data-shp="' + item[0] + '">' + item[1] + '</button>';
    }).join('');

    EWE.ui.openModal({
      title: '⬠ Shapes & Symbols',
      html:
        '<div class="modal-grid-2" style="margin-bottom:8px;">' +
          '<div class="field-group"><label class="field-label">Fill Color</label><input id="shpFill" type="color" value="#dbeafe" /></div>' +
          '<div class="field-group"><label class="field-label">Stroke Color</label><input id="shpStroke" type="color" value="#1e293b" /></div>' +
        '</div>' +
        '<div class="modal-grid-2">' + btns + '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.shp-pick').forEach(function (b) {
          b.addEventListener('click', function () {
            var fill = body.querySelector('#shpFill').value;
            var stroke = body.querySelector('#shpStroke').value;
            var svg = buildShapeSvg(b.dataset.shp, fill, stroke);
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret('<span class="ewe-shape-box" contenteditable="false" data-rot="0">' + svg + '</span>&nbsp;');
          });
        });
      }
    });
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

  /* ========================================================================
     DIVIDER LINES, NOTICE BOX, DATE, LINK & BREAKS
     ======================================================================== */
  function openLineModal() {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: '― Insert Divider Line',
      html:
        '<div class="modal-grid-2">' +
          '<button class="btn ln-opt" data-w="35%" data-b="1px solid #111827" type="button">Short Line</button>' +
          '<button class="btn ln-opt" data-w="65%" data-b="1.5px solid #111827" type="button">Medium Line</button>' +
          '<button class="btn ln-opt" data-w="100%" data-b="1.5px solid #111827" type="button">Full Width</button>' +
          '<button class="btn ln-opt" data-w="100%" data-b="4px double #111827" type="button">Double Line</button>' +
        '</div>',
      buttons: [{ label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.ln-opt').forEach(function (b) {
          b.addEventListener('click', function () {
            var w = b.dataset.w;
            var border = b.dataset.b;
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret('<hr style="width:' + w + ';border:none;border-top:' + border + ';margin:10pt auto;" /><p><br></p>');
          });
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

    container.addEventListener('click', function (e) {
      var imgWrap = e.target.closest('.ewe-image-wrap');
      var shapeBox = e.target.closest('.ewe-shape-box');
      var td = e.target.closest('td, th');

      container.querySelectorAll('.selected').forEach(function (el) { el.classList.remove('selected'); });
      hideAllContextBars();

      if (imgWrap) {
        state.activeImageWrap = imgWrap;
        imgWrap.classList.add('selected');
        global.document.getElementById('contextImageBar').hidden = false;
      } else if (shapeBox) {
        state.activeShapeBox = shapeBox;
        shapeBox.classList.add('selected');
        global.document.getElementById('contextShapeBar').hidden = false;
      } else if (td) {
        state.activeCell = td;
        global.document.getElementById('contextTableBar').hidden = false;
      }
    });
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
      EWE.doc.insertHtmlAtCaret('<div style="border:1.5px solid #334155;padding:10px;margin:8pt 0;background:#ffffff;width:85%;">টেক্সট বক্সে লিখুন...</div><p><br></p>');
    });
    byId('btnInsertLine').addEventListener('click', openLineModal);
    byId('btnInsertNoticeBox').addEventListener('click', function () {
      EWE.doc.insertHtmlAtCaret('<div class="ewe-notice-box"><strong>বিজ্ঞপ্তি / নোটিশ:</strong><br/>এখানে বিস্তারিত লিখুন...</div><p><br></p>');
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

    // Context bars delegation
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
      if (!btn || !state.activeShapeBox) return;
      var act = btn.dataset.shp;
      if (act === 'rotate') {
        var nextRot = (Number(state.activeShapeBox.dataset.rot || 0) + 15) % 360;
        state.activeShapeBox.dataset.rot = String(nextRot);
        state.activeShapeBox.style.transform = 'rotate(' + nextRot + 'deg)';
      } else if (act === 'duplicate') {
        var clone = state.activeShapeBox.cloneNode(true);
        clone.classList.remove('selected');
        state.activeShapeBox.parentNode.insertBefore(clone, state.activeShapeBox.nextSibling);
      } else if (act === 'delete') {
        state.activeShapeBox.remove();
        hideAllContextBars();
      } else if (act === 'edit') {
        var svg = state.activeShapeBox.querySelector('svg');
        if (svg) {
          EWE.ui.openModal({
            title: 'Shape Color & Size',
            html:
              '<div class="field-group"><label class="field-label">Scale (%)</label><input id="shpScale" type="range" min="40" max="220" value="100" /></div>',
            buttons: [{ label: 'Done', className: 'btn btn-primary', onClick: EWE.ui.closeModal }],
            onMount: function (b) {
              b.querySelector('#shpScale').addEventListener('input', function (ev) {
                svg.style.transform = 'scale(' + (Number(ev.target.value) / 100) + ')';
              });
            }
          });
        }
      }
      EWE.doc.markDirty('Shape Edit');
    });
  }

  EWE.insertTools = {
    init: init,
    insertImageDataUrl: insertImageDataUrl
  };
})(window);
