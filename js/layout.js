/* ==========================================================================
   EASY WORD EDITOR - Page Setup, Columns, Header/Footer, Borders & Watermark
   Shared Namespace: window.EWE.layout
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  function toUnit(mm, unit) {
    if (unit === 'cm') return Number((mm / 10).toFixed(2));
    if (unit === 'in') return Number((mm / 25.4).toFixed(2));
    return Number(Number(mm).toFixed(1));
  }

  function fromUnit(val, unit) {
    var num = Number(val) || 0;
    if (unit === 'cm') return Number((num * 10).toFixed(1));
    if (unit === 'in') return Number((num * 25.4).toFixed(1));
    return Number(num.toFixed(1));
  }

  function syncUiFromDoc() {
    var doc = EWE.doc.getCurrent();
    var oriBtn = global.document.getElementById('btnOrientationToggle');
    if (oriBtn) {
      oriBtn.textContent = doc.pageSetup.orientation === 'landscape' ? '🔄 Landscape' : '🔄 Portrait';
    }
  }

  function openPageSetupModal() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var unit = ps.margins.unit || 'mm';

    EWE.ui.openModal({
      title: '📄 Page Setup',
      html:
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Paper Size</label>' +
            '<select id="psPaper" class="form-select">' +
              '<option value="a4"' + (ps.paper === 'a4' ? ' selected' : '') + '>A4 (210×297mm)</option>' +
              '<option value="legal"' + (ps.paper === 'legal' ? ' selected' : '') + '>Legal (215.9×355.6mm)</option>' +
              '<option value="letter"' + (ps.paper === 'letter' ? ' selected' : '') + '>Letter (215.9×279.4mm)</option>' +
              '<option value="foolscap"' + (ps.paper === 'foolscap' ? ' selected' : '') + '>Foolscap (215.9×330.2mm)</option>' +
              '<option value="custom"' + (ps.paper === 'custom' ? ' selected' : '') + '>Custom (mm)</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">Orientation</label>' +
            '<select id="psOri" class="form-select">' +
              '<option value="portrait"' + (ps.orientation === 'portrait' ? ' selected' : '') + '>Portrait</option>' +
              '<option value="landscape"' + (ps.orientation === 'landscape' ? ' selected' : '') + '>Landscape</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">Width (mm)</label><input id="psW" class="form-input" type="number" step="0.1" value="' + ps.widthMm + '" /></div>' +
          '<div class="field-group"><label class="field-label">Height (mm)</label><input id="psH" class="form-input" type="number" step="0.1" value="' + ps.heightMm + '" /></div>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Margin Unit</label>' +
          '<select id="psUnit" class="form-select">' +
            '<option value="mm"' + (unit === 'mm' ? ' selected' : '') + '>Millimeters (mm)</option>' +
            '<option value="cm"' + (unit === 'cm' ? ' selected' : '') + '>Centimeters (cm)</option>' +
            '<option value="in"' + (unit === 'in' ? ' selected' : '') + '>Inches (in)</option>' +
          '</select>' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Top</label><input id="psMT" class="form-input" type="number" step="0.1" value="' + toUnit(ps.margins.top, unit) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Bottom</label><input id="psMB" class="form-input" type="number" step="0.1" value="' + toUnit(ps.margins.bottom, unit) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Left</label><input id="psML" class="form-input" type="number" step="0.1" value="' + toUnit(ps.margins.left, unit) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Right</label><input id="psMR" class="form-input" type="number" step="0.1" value="' + toUnit(ps.margins.right, unit) + '" /></div>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Binding Gutter</label><input id="psMG" class="form-input" type="number" step="0.1" value="' + toUnit(ps.margins.gutter || 0, unit) + '" /></div>',
      buttons: [
        {
          label: 'Apply Page Setup',
          className: 'btn btn-primary',
          onClick: function () {
            var u = global.document.getElementById('psUnit').value;
            ps.paper = global.document.getElementById('psPaper').value;
            ps.orientation = global.document.getElementById('psOri').value;
            ps.widthMm = Number(global.document.getElementById('psW').value) || 210;
            ps.heightMm = Number(global.document.getElementById('psH').value) || 297;
            ps.margins.unit = u;
            ps.margins.top = fromUnit(global.document.getElementById('psMT').value, u);
            ps.margins.bottom = fromUnit(global.document.getElementById('psMB').value, u);
            ps.margins.left = fromUnit(global.document.getElementById('psML').value, u);
            ps.margins.right = fromUnit(global.document.getElementById('psMR').value, u);
            ps.margins.gutter = fromUnit(global.document.getElementById('psMG').value, u);

            EWE.ui.closeModal();
            syncUiFromDoc();
            EWE.doc.markDirty('Page Setup');
            if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
            else EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelector('#psPaper').addEventListener('change', function (e) {
          var dim = EWE.doc.PAPER_SIZES[e.target.value];
          if (dim) {
            body.querySelector('#psW').value = dim.widthMm;
            body.querySelector('#psH').value = dim.heightMm;
          }
        });
      }
    });
  }

  function openMarginPresetsModal() {
    var presets = [
      ['Normal (1 inch / 25.4mm)', 25.4, 25.4, 25.4, 25.4],
      ['Narrow (12.7mm)', 12.7, 12.7, 12.7, 12.7],
      ['Moderate (25.4 / 19mm)', 25.4, 25.4, 19.0, 19.0],
      ['Wide (50.8mm L/R)', 25.4, 25.4, 50.8, 50.8],
      ['Bangladesh Court / Legal', 20.0, 25.4, 38.0, 20.0]
    ];
    var html = presets.map(function (p, i) {
      return '<button type="button" class="btn m-preset" data-i="' + i + '" style="justify-content:flex-start;">' + p[0] + '</button>';
    }).join('');
    EWE.ui.openModal({
      title: '📏 Margin Presets',
      html: '<div style="display:flex;flex-direction:column;gap:8px;">' + html + '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.m-preset').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = presets[Number(b.dataset.i)];
            var m = EWE.doc.getCurrent().pageSetup.margins;
            m.top = p[1]; m.bottom = p[2]; m.left = p[3]; m.right = p[4];
            EWE.ui.closeModal();
            EWE.doc.markDirty('Margin Preset');
            EWE.pagination.renderDocument(false);
          });
        });
      }
    });
  }

  function openColumnsModal() {
    var cols = EWE.doc.getCurrent().pageSetup.columns;
    EWE.ui.openModal({
      title: '⫼ Page Columns (১ / ২ / ৩ ভাগ)',
      html:
        '<div class="field-group"><label class="field-label">কলাম সংখ্যা</label>' +
          '<select id="colCount" class="form-select">' +
            '<option value="1"' + (cols.count === 1 ? ' selected' : '') + '>1 Column (Normal)</option>' +
            '<option value="2"' + (cols.count === 2 ? ' selected' : '') + '>2 Columns (২ কলাম)</option>' +
            '<option value="3"' + (cols.count === 3 ? ' selected' : '') + '>3 Columns (৩ কলাম)</option>' +
          '</select>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Column Gap (mm)</label><input id="colGap" class="form-input" type="number" min="2" max="25" value="' + (cols.gapMm || 8) + '" /></div>' +
        '<label class="checkbox-inline"><input id="colDiv" type="checkbox"' + (cols.divider ? ' checked' : '') + ' /> কলামের মাঝখানে লম্বালম্বি দাগ (Divider Line)</label>',
      buttons: [
        {
          label: 'Apply Columns',
          className: 'btn btn-primary',
          onClick: function () {
            cols.count = Number(global.document.getElementById('colCount').value) || 1;
            cols.gapMm = Number(global.document.getElementById('colGap').value) || 8;
            cols.divider = global.document.getElementById('colDiv').checked;
            EWE.ui.closeModal();
            EWE.doc.markDirty('Columns');
            EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openSideBlocksModal() {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: '▥ Side-by-Side Independent Blocks',
      html: '<p class="muted-note">পাশাপাশি ২ বা ৩টি স্বাধীন বক্স বসাতে বেছে নিন:</p>',
      buttons: [
        {
          label: '2 Side Blocks',
          className: 'btn btn-primary',
          onClick: function () {
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret(
              '<div class="ewe-side-blocks" style="grid-template-columns:1fr 1fr;">' +
                '<div class="ewe-side-col">বাম কলামের লেখা...</div>' +
                '<div class="ewe-side-col">ডান কলামের লেখা...</div>' +
              '</div><p><br></p>'
            );
          }
        },
        {
          label: '3 Side Blocks',
          className: 'btn',
          onClick: function () {
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret(
              '<div class="ewe-side-blocks" style="grid-template-columns:1fr 1fr 1fr;">' +
                '<div class="ewe-side-col">কলাম ১...</div>' +
                '<div class="ewe-side-col">কলাম ২...</div>' +
                '<div class="ewe-side-col">কলাম ৩...</div>' +
              '</div><p><br></p>'
            );
          }
        }
      ]
    });
  }

  function openHeaderFooterModal() {
    var ps = EWE.doc.getCurrent().pageSetup;
    EWE.ui.openModal({
      title: '📑 Header, Footer & Page Numbers',
      html:
        '<div class="field-group"><label class="field-label">Header Text (সব পেজে দেখাবে)</label><input id="hfHead" class="form-input" type="text" value="' + (ps.headerText || '').replace(/"/g, '&quot;') + '" /></div>' +
        '<div class="field-group"><label class="field-label">Footer Text</label><input id="hfFoot" class="form-input" type="text" value="' + (ps.footerText || '').replace(/"/g, '&quot;') + '" /></div>' +
        '<div class="field-group"><label class="field-label">Page Number Format</label>' +
          '<select id="hfNum" class="form-select">' +
            '<option value="page-x-of-n"' + (ps.pageNumberFormat === 'page-x-of-n' ? ' selected' : '') + '>Page 1 of N</option>' +
            '<option value="bn-x-of-n"' + (ps.pageNumberFormat === 'bn-x-of-n' ? ' selected' : '') + '>পৃষ্ঠা ১ / N</option>' +
            '<option value="1"' + (ps.pageNumberFormat === '1' ? ' selected' : '') + '>1, 2, 3...</option>' +
            '<option value="roman"' + (ps.pageNumberFormat === 'roman' ? ' selected' : '') + '>i, ii, iii...</option>' +
            '<option value="none"' + (ps.pageNumberFormat === 'none' ? ' selected' : '') + '>None (No Page Number)</option>' +
          '</select>' +
        '</div>',
      buttons: [
        {
          label: 'Save Header/Footer',
          className: 'btn btn-primary',
          onClick: function () {
            ps.headerText = global.document.getElementById('hfHead').value;
            ps.footerText = global.document.getElementById('hfFoot').value;
            ps.pageNumberFormat = global.document.getElementById('hfNum').value;
            EWE.ui.closeModal();
            EWE.doc.markDirty('Header/Footer');
            EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openPageBorderModal() {
    var pb = EWE.doc.getCurrent().pageSetup.pageBorder;
    EWE.ui.openModal({
      title: '▢ Page Border',
      html:
        '<label class="checkbox-inline"><input id="pbEnable" type="checkbox"' + (pb.enabled ? ' checked' : '') + ' /> Enable Page Border</label>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Style</label><select id="pbStyle" class="form-select"><option value="solid">Solid</option><option value="double">Double</option><option value="dashed">Dashed</option></select></div>' +
          '<div class="field-group"><label class="field-label">Width (px)</label><input id="pbWidth" class="form-input" type="number" min="1" max="8" value="' + (pb.widthPx || 1) + '" /></div>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Border Color</label><input id="pbColor" type="color" value="' + (pb.color || '#111827') + '" /></div>',
      buttons: [
        {
          label: 'Apply',
          className: 'btn btn-primary',
          onClick: function () {
            pb.enabled = global.document.getElementById('pbEnable').checked;
            pb.style = global.document.getElementById('pbStyle').value;
            pb.widthPx = Number(global.document.getElementById('pbWidth').value) || 1;
            pb.color = global.document.getElementById('pbColor').value;
            EWE.ui.closeModal();
            EWE.doc.markDirty('Page Border');
            EWE.pagination.renderDocument(false);
          }
        }
      ]
    });
  }

  function openWatermarkModal() {
    var wm = EWE.doc.getCurrent().pageSetup.watermark;
    EWE.ui.openModal({
      title: '💧 Watermark',
      html:
        '<div class="field-group"><label class="field-label">Watermark Type</label>' +
          '<select id="wmType" class="form-select">' +
            '<option value="none"' + (wm.type === 'none' ? ' selected' : '') + '>None</option>' +
            '<option value="text"' + (wm.type === 'text' ? ' selected' : '') + '>Text Watermark</option>' +
            '<option value="image"' + (wm.type === 'image' ? ' selected' : '') + '>Image Watermark</option>' +
          '</select>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">Watermark Text</label><input id="wmText" class="form-input" type="text" value="' + (wm.text || 'CONFIDENTIAL') + '" /></div>' +
        '<div class="field-group"><label class="field-label">Opacity</label><input id="wmOp" type="range" min="0.05" max="0.5" step="0.05" value="' + (wm.opacity || 0.12) + '" /></div>' +
        '<button id="btnWmPickImg" class="btn btn-sm" type="button">🖼️ Pick Watermark Image</button>',
      buttons: [
        {
          label: 'Apply',
          className: 'btn btn-primary',
          onClick: function () {
            wm.type = global.document.getElementById('wmType').value;
            wm.text = global.document.getElementById('wmText').value;
            wm.opacity = Number(global.document.getElementById('wmOp').value) || 0.12;
            EWE.ui.closeModal();
            EWE.doc.markDirty('Watermark');
            EWE.pagination.renderDocument(false);
          }
        }
      ],
      onMount: function (body) {
        body.querySelector('#btnWmPickImg').addEventListener('click', function () {
          var inp = global.document.getElementById('hiddenImageInput');
          inp.onchange = function () {
            var f = inp.files && inp.files[0];
            if (!f) return;
            var r = new FileReader();
            r.onload = function () {
              wm.imageData = r.result;
              body.querySelector('#wmType').value = 'image';
              EWE.ui.showToast('Watermark image loaded');
            };
            r.readAsDataURL(f);
            inp.value = '';
          };
          inp.click();
        });
      }
    });
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    byId('btnPageSetup').addEventListener('click', openPageSetupModal);
    byId('btnMarginPresets').addEventListener('click', openMarginPresetsModal);
    byId('btnOrientationToggle').addEventListener('click', function () {
      var ps = EWE.doc.getCurrent().pageSetup;
      ps.orientation = ps.orientation === 'landscape' ? 'portrait' : 'landscape';
      syncUiFromDoc();
      EWE.doc.markDirty('Orientation');
      EWE.pagination.renderDocument(false);
    });
    byId('btnColumnsSetup').addEventListener('click', openColumnsModal);
    byId('btnInsertSideBlocks').addEventListener('click', openSideBlocksModal);
    byId('btnHeaderFooterSetup').addEventListener('click', openHeaderFooterModal);
    byId('btnPageBorder').addEventListener('click', openPageBorderModal);
    byId('btnPageColor').addEventListener('click', function () {
      var ps = EWE.doc.getCurrent().pageSetup;
      EWE.ui.openModal({
        title: '🎨 Paper Background Tint',
        html: '<input id="pgColorPick" type="color" value="' + (ps.pageColor || '#ffffff') + '" style="width:100%;height:46px;" />',
        buttons: [
          {
            label: 'Apply',
            className: 'btn btn-primary',
            onClick: function () {
              ps.pageColor = global.document.getElementById('pgColorPick').value;
              EWE.ui.closeModal();
              EWE.doc.markDirty('Page Color');
              EWE.pagination.renderDocument(false);
            }
          },
          {
            label: 'Reset White',
            className: 'btn',
            onClick: function () {
              ps.pageColor = '#ffffff';
              EWE.ui.closeModal();
              EWE.doc.markDirty('Reset White Paper');
              EWE.pagination.renderDocument(false);
            }
          }
        ]
      });
    });
    byId('btnWatermark').addEventListener('click', openWatermarkModal);
  }

  EWE.layout = {
    init: init,
    syncUiFromDoc: syncUiFromDoc
  };
})(window);
