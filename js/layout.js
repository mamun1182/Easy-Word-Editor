/* ==========================================================================
   EASY WORD EDITOR - Page Setup, Separate Inch/cm/mm Margin Studio,
   6-Position Page Numbers, Header/Footer Toggle, Page Color & Watermark
   Shared Namespace: window.EWE.layout
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  function toUnit(mm, unit) {
    if (unit === 'cm') return Number((Number(mm || 0) / 10).toFixed(2));
    if (unit === 'in') return Number((Number(mm || 0) / 25.4).toFixed(2));
    return Number(Number(mm || 0).toFixed(1));
  }

  function fromUnit(val, unit) {
    var num = Math.max(0, Number(val) || 0);
    if (unit === 'cm') return Number((num * 10).toFixed(1));
    if (unit === 'in') return Number((num * 25.4).toFixed(1));
    return Number(num.toFixed(1));
  }

  function formatMarginVal(mm, unit) {
    var v = toUnit(mm, unit);
    if (unit === 'in') return v.toFixed(2) + '"';
    if (unit === 'cm') return v.toFixed(2) + ' cm';
    return v.toFixed(1) + ' mm';
  }

  function syncRulerUnit(unit) {
    if ((unit === 'cm' || unit === 'in') && EWE.app && EWE.app.getSettings) {
      var st = EWE.app.getSettings();
      st.rulerUnit = unit;
      var ruBtn = global.document.getElementById('btnToggleRulerUnit');
      if (ruBtn) ruBtn.textContent = unit === 'cm' ? 'cm / in' : 'in / cm';
      if (EWE.storage) EWE.storage.saveSettings(st);
    }
  }

  function syncUiFromDoc() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var oriBtn = global.document.getElementById('btnOrientationToggle');
    if (oriBtn) {
      oriBtn.textContent = ps.orientation === 'landscape' ? '🔄 Landscape' : '🔄 Portrait';
    }
    var pnBtn = global.document.getElementById('btnPageNumSetup');
    if (pnBtn) {
      pnBtn.classList.toggle('active', !!(ps.pageNumber && ps.pageNumber.enabled));
    }
    var hBtn = global.document.getElementById('btnEditHeader');
    if (hBtn) {
      hBtn.classList.toggle('active', !!ps.headerEnabled);
    }
    var fBtn = global.document.getElementById('btnEditFooter');
    if (fBtn) {
      fBtn.classList.toggle('active', !!ps.footerEnabled);
    }
    global.document.documentElement.style.setProperty('--paper-bg', ps.pageBgCss || ps.pageColor || '#ffffff');
  }

  function openPageNumberModal() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var pn = ps.pageNumber || { enabled: false, position: 'bottom-right', format: 'page-x-of-n', startFrom: 1, diffFirstPage: false };
    var selPos = pn.position || 'bottom-right';

    var positions = [
      ['top-left', '↖ উপরে বামে'],
      ['top-center', '↑ উপরে মাঝে'],
      ['top-right', '↗ উপরে ডানে'],
      ['bottom-left', '↙ নিচে বামে'],
      ['bottom-center', '↓ নিচে মাঝে'],
      ['bottom-right', '↘ নিচে ডানে']
    ];

    var posButtonsHtml = positions.map(function (p) {
      return '<button type="button" class="btn btn-sm pn-pos-btn' + (selPos === p[0] ? ' btn-primary' : '') + '" data-pos="' + p[0] + '">' + p[1] + '</button>';
    }).join('');

    EWE.ui.openModal({
      title: '🔢 অটো পেজ নম্বর ও অবস্থান',
      html:
        '<label class="checkbox-inline"><input id="pnEnable" type="checkbox"' + (pn.enabled ? ' checked' : '') + ' /> পেজ নম্বর চালু রাখুন</label>' +
        '<div class="field-group">' +
          '<label class="field-label">অবস্থান বেছে নিন (বামে / মাঝে / ডানে):</label>' +
          '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">' + posButtonsHtml + '</div>' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">নম্বরের ধরন</label>' +
            '<select id="pnFmt" class="form-select">' +
              '<option value="bn-1"' + (pn.format === 'bn-1' ? ' selected' : '') + '>১, ২, ৩ (বাংলা)</option>' +
              '<option value="bn-x-of-n"' + (pn.format === 'bn-x-of-n' ? ' selected' : '') + '>পৃষ্ঠা ১ / N</option>' +
              '<option value="1"' + (pn.format === '1' ? ' selected' : '') + '>1, 2, 3 (English)</option>' +
              '<option value="page-x-of-n"' + (pn.format === 'page-x-of-n' ? ' selected' : '') + '>Page 1 of N</option>' +
              '<option value="roman"' + (pn.format === 'roman' ? ' selected' : '') + '>i, ii, iii (Roman)</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group"><label class="field-label">শুরু হবে কত থেকে?</label>' +
            '<input id="pnStart" class="form-input" type="number" min="1" max="999" value="' + (pn.startFrom || 1) + '" />' +
          '</div>' +
        '</div>' +
        '<label class="checkbox-inline"><input id="pnDiffFirst" type="checkbox"' + (pn.diffFirstPage ? ' checked' : '') + ' /> ১ম পেজে নম্বর দেখাবেন না</label>',
      buttons: [
        {
          label: 'Apply Page Number',
          className: 'btn btn-primary',
          onClick: function () {
            ps.pageNumber = {
              enabled: global.document.getElementById('pnEnable').checked,
              position: selPos,
              format: global.document.getElementById('pnFmt').value,
              startFrom: Math.max(1, Number(global.document.getElementById('pnStart').value) || 1),
              diffFirstPage: global.document.getElementById('pnDiffFirst').checked
            };
            EWE.ui.closeModal();
            syncUiFromDoc();
            EWE.doc.markDirty('Page Number');
            EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelectorAll('.pn-pos-btn').forEach(function (b) {
          b.addEventListener('click', function () {
            selPos = b.dataset.pos;
            body.querySelector('#pnEnable').checked = true;
            body.querySelectorAll('.pn-pos-btn').forEach(function (x) {
              x.classList.toggle('btn-primary', x === b);
            });
          });
        });
      }
    });
  }

  function openPageSetupModal() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var activeUnit = ps.margins.unit || 'in';

    EWE.ui.openModal({
      title: '📄 Page Setup (ইঞ্চি / সেন্টিমিটার / mm)',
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
        '<div class="field-group">' +
          '<label class="field-label">মার্জিনের একক বেছে নিন (Unit):</label>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">' +
            '<button type="button" class="btn btn-sm ps-unit-btn' + (activeUnit === 'in' ? ' btn-primary' : '') + '" data-u="in">📏 ইঞ্চি (Inch)</button>' +
            '<button type="button" class="btn btn-sm ps-unit-btn' + (activeUnit === 'cm' ? ' btn-primary' : '') + '" data-u="cm">📐 সেন্টিমিটার (cm)</button>' +
            '<button type="button" class="btn btn-sm ps-unit-btn' + (activeUnit === 'mm' ? ' btn-primary' : '') + '" data-u="mm">mm</button>' +
          '</div>' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label id="psLblT" class="field-label">Top (' + activeUnit + ')</label><input id="psMT" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(ps.margins.top, activeUnit) + '" /></div>' +
          '<div class="field-group"><label id="psLblB" class="field-label">Bottom (' + activeUnit + ')</label><input id="psMB" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(ps.margins.bottom, activeUnit) + '" /></div>' +
          '<div class="field-group"><label id="psLblL" class="field-label">Left (' + activeUnit + ')</label><input id="psML" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(ps.margins.left, activeUnit) + '" /></div>' +
          '<div class="field-group"><label id="psLblR" class="field-label">Right (' + activeUnit + ')</label><input id="psMR" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(ps.margins.right, activeUnit) + '" /></div>' +
        '</div>' +
        '<div class="field-group"><label id="psLblG" class="field-label">Binding Gutter (' + activeUnit + ')</label><input id="psMG" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(ps.margins.gutter || 0, activeUnit) + '" /></div>',
      buttons: [
        {
          label: 'Apply Page Setup',
          className: 'btn btn-primary',
          onClick: function () {
            ps.paper = global.document.getElementById('psPaper').value;
            ps.orientation = global.document.getElementById('psOri').value;
            ps.widthMm = Number(global.document.getElementById('psW').value) || 210;
            ps.heightMm = Number(global.document.getElementById('psH').value) || 297;
            ps.margins.unit = activeUnit;
            ps.margins.top = fromUnit(global.document.getElementById('psMT').value, activeUnit);
            ps.margins.bottom = fromUnit(global.document.getElementById('psMB').value, activeUnit);
            ps.margins.left = fromUnit(global.document.getElementById('psML').value, activeUnit);
            ps.margins.right = fromUnit(global.document.getElementById('psMR').value, activeUnit);
            ps.margins.gutter = fromUnit(global.document.getElementById('psMG').value, activeUnit);

            syncRulerUnit(activeUnit);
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

        body.querySelectorAll('.ps-unit-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var nextU = btn.dataset.u;
            if (nextU === activeUnit) return;
            var ids = ['#psMT', '#psMB', '#psML', '#psMR', '#psMG'];
            ids.forEach(function (id) {
              var inp = body.querySelector(id);
              if (!inp) return;
              var mmVal = fromUnit(inp.value, activeUnit);
              inp.value = toUnit(mmVal, nextU);
            });
            activeUnit = nextU;
            body.querySelector('#psLblT').textContent = 'Top (' + activeUnit + ')';
            body.querySelector('#psLblB').textContent = 'Bottom (' + activeUnit + ')';
            body.querySelector('#psLblL').textContent = 'Left (' + activeUnit + ')';
            body.querySelector('#psLblR').textContent = 'Right (' + activeUnit + ')';
            body.querySelector('#psLblG').textContent = 'Binding Gutter (' + activeUnit + ')';
            body.querySelectorAll('.ps-unit-btn').forEach(function (b) {
              b.classList.toggle('btn-primary', b === btn);
            });
          });
        });
      }
    });
  }

  function openMarginPresetsModal() {
    var m = EWE.doc.getCurrent().pageSetup.margins;
    var activeUnit = m.unit || 'in';

    var presets = [
      { title: 'Zero Margin (চারদিক ০)', t: 0, b: 0, l: 0, r: 0 },
      { title: 'Normal (সাধারণ)', t: 25.4, b: 25.4, l: 25.4, r: 25.4 },
      { title: 'Narrow (চিকন)', t: 12.7, b: 12.7, l: 12.7, r: 12.7 },
      { title: 'Moderate (মাঝারি)', t: 25.4, b: 25.4, l: 19.05, r: 19.05 },
      { title: 'Wide Left (বামে বেশি)', t: 20.3, b: 25.4, l: 38.1, r: 20.3 }
    ];

    EWE.ui.openModal({
      title: '📏 Margins (ইঞ্চি / সেন্টিমিটার)',
      html:
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">' +
          '<button type="button" class="btn btn-sm m-unit-btn' + (activeUnit === 'in' ? ' btn-primary' : '') + '" data-u="in">📏 ইঞ্চি (Inch)</button>' +
          '<button type="button" class="btn btn-sm m-unit-btn' + (activeUnit === 'cm' ? ' btn-primary' : '') + '" data-u="cm">📐 সেন্টিমিটার (cm)</button>' +
          '<button type="button" class="btn btn-sm m-unit-btn' + (activeUnit === 'mm' ? ' btn-primary' : '') + '" data-u="mm">mm</button>' +
        '</div>' +
        '<div id="marginPresetList" style="display:flex;flex-direction:column;gap:6px;"></div>' +
        '<div style="border-top:1px solid rgba(255,255,255,0.12);padding-top:8px;">' +
          '<div id="mCustomTitle" class="field-label" style="margin-bottom:6px;font-weight:600;">কাস্টম মার্জিন (' + activeUnit + '):</div>' +
          '<div class="modal-grid-2">' +
            '<div class="field-group"><label id="mLblT" class="field-label">Top (' + activeUnit + ')</label><input id="mCusT" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(m.top, activeUnit) + '" /></div>' +
            '<div class="field-group"><label id="mLblB" class="field-label">Bottom (' + activeUnit + ')</label><input id="mCusB" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(m.bottom, activeUnit) + '" /></div>' +
            '<div class="field-group"><label id="mLblL" class="field-label">Left (' + activeUnit + ')</label><input id="mCusL" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(m.left, activeUnit) + '" /></div>' +
            '<div class="field-group"><label id="mLblR" class="field-label">Right (' + activeUnit + ')</label><input id="mCusR" class="form-input" type="number" min="0" step="0.05" value="' + toUnit(m.right, activeUnit) + '" /></div>' +
          '</div>' +
        '</div>',
      buttons: [
        {
          label: 'Apply Custom',
          className: 'btn btn-primary',
          onClick: function () {
            m.unit = activeUnit;
            m.top = fromUnit(global.document.getElementById('mCusT').value, activeUnit);
            m.bottom = fromUnit(global.document.getElementById('mCusB').value, activeUnit);
            m.left = fromUnit(global.document.getElementById('mCusL').value, activeUnit);
            m.right = fromUnit(global.document.getElementById('mCusR').value, activeUnit);
            syncRulerUnit(activeUnit);
            EWE.ui.closeModal();
            EWE.doc.markDirty('Custom Margin');
            if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
            else EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        var listEl = body.querySelector('#marginPresetList');

        var renderPresets = function () {
          listEl.innerHTML = '';
          presets.forEach(function (p) {
            var btn = global.document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-sm';
            btn.style.justifyContent = 'space-between';
            btn.innerHTML =
              '<span>' + p.title + '</span>' +
              '<span style="color:#93c5fd;font-size:11px;">' +
                formatMarginVal(p.t, activeUnit) + ' / ' + formatMarginVal(p.l, activeUnit) +
              '</span>';
            btn.addEventListener('click', function () {
              m.unit = activeUnit;
              m.top = p.t; m.bottom = p.b; m.left = p.l; m.right = p.r;
              syncRulerUnit(activeUnit);
              EWE.ui.closeModal();
              EWE.doc.markDirty('Margin Preset');
              if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
              else EWE.pagination.renderDocument(false);
            });
            listEl.appendChild(btn);
          });
        };

        renderPresets();

        body.querySelectorAll('.m-unit-btn').forEach(function (uBtn) {
          uBtn.addEventListener('click', function () {
            var nextU = uBtn.dataset.u;
            if (nextU === activeUnit) return;
            ['#mCusT', '#mCusB', '#mCusL', '#mCusR'].forEach(function (id) {
              var inp = body.querySelector(id);
              if (!inp) return;
              var mm = fromUnit(inp.value, activeUnit);
              inp.value = toUnit(mm, nextU);
            });
            activeUnit = nextU;
            body.querySelector('#mCustomTitle').textContent = 'কাস্টম মার্জিন (' + activeUnit + '):';
            body.querySelector('#mLblT').textContent = 'Top (' + activeUnit + ')';
            body.querySelector('#mLblB').textContent = 'Bottom (' + activeUnit + ')';
            body.querySelector('#mLblL').textContent = 'Left (' + activeUnit + ')';
            body.querySelector('#mLblR').textContent = 'Right (' + activeUnit + ')';
            body.querySelectorAll('.m-unit-btn').forEach(function (x) {
              x.classList.toggle('btn-primary', x === uBtn);
            });
            renderPresets();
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
    var esc = function (v) { return String(v || '').replace(/"/g, '&quot;'); };
    var hasH = !!ps.headerEnabled;
    var hasF = !!ps.footerEnabled;

    EWE.ui.openModal({
      title: '📑 হেডার ও ফুটার (বাম / মাঝ / ডান)',
      html:
        '<label class="checkbox-inline"><input id="hfHeadOn" type="checkbox"' + (hasH ? ' checked' : '') + ' /> হেডার (Header) চালু রাখুন</label>' +
        '<div style="display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border:1px solid rgba(255,255,255,0.1);border-radius:6px;">' +
          '<input id="hfHL" class="form-input" type="text" value="' + esc(ps.headerLeft || '') + '" placeholder="◧ হেডার বামে..." />' +
          '<input id="hfHC" class="form-input" type="text" value="' + esc(ps.headerCenter || '') + '" placeholder="◫ হেডার মাঝে..." />' +
          '<input id="hfHR" class="form-input" type="text" value="' + esc(ps.headerRight || '') + '" placeholder="◨ হেডার ডানে..." />' +
        '</div>' +
        '<label class="checkbox-inline" style="margin-top:4px;"><input id="hfFootOn" type="checkbox"' + (hasF ? ' checked' : '') + ' /> ফুটার (Footer) চালু রাখুন</label>' +
        '<div style="display:grid;grid-template-columns:1fr;gap:6px;padding:6px;border:1px solid rgba(255,255,255,0.1);border-radius:6px;">' +
          '<input id="hfFL" class="form-input" type="text" value="' + esc(ps.footerLeft || '') + '" placeholder="◧ ফুটার বামে..." />' +
          '<input id="hfFC" class="form-input" type="text" value="' + esc(ps.footerCenter || '') + '" placeholder="◫ ফুটার মাঝে..." />' +
          '<input id="hfFR" class="form-input" type="text" value="' + esc(ps.footerRight || '') + '" placeholder="◨ ফুটার ডানে..." />' +
        '</div>',
      buttons: [
        {
          label: 'Save & Apply',
          className: 'btn btn-primary',
          onClick: function () {
            ps.headerEnabled = global.document.getElementById('hfHeadOn').checked;
            ps.headerLeft = global.document.getElementById('hfHL').value;
            ps.headerCenter = global.document.getElementById('hfHC').value;
            ps.headerRight = global.document.getElementById('hfHR').value;
            ps.headerText = [ps.headerLeft, ps.headerCenter, ps.headerRight].filter(Boolean).join(' | ');

            ps.footerEnabled = global.document.getElementById('hfFootOn').checked;
            ps.footerLeft = global.document.getElementById('hfFL').value;
            ps.footerCenter = global.document.getElementById('hfFC').value;
            ps.footerRight = global.document.getElementById('hfFR').value;
            ps.footerText = [ps.footerLeft, ps.footerCenter, ps.footerRight].filter(Boolean).join(' | ');

            EWE.ui.closeModal();
            EWE.doc.markDirty('Header/Footer');
            EWE.pagination.renderDocument(false);
          }
        },
        {
          label: '🔢 Page No.',
          className: 'btn',
          onClick: function () {
            EWE.ui.closeModal();
            openPageNumberModal();
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openPageColorModal() {
    var ps = EWE.doc.getCurrent().pageSetup;
    var mode = ps.pageBgCss ? 'multi' : 'solid';
    var curSolid = ps.pageColor || '#ffffff';
    var curBgCss = ps.pageBgCss || '';

    var solidSwatches = [
      ['#ffffff', 'White'],
      ['#fdf6e3', 'Warm Cream'],
      ['#eef6ff', 'Soft Blue'],
      ['#eefaf0', 'Mint Green'],
      ['#fff1f2', 'Soft Rose'],
      ['#fef9c3', 'Lemon Paper'],
      ['#f3e8ff', 'Lavender'],
      ['#f1f5f9', 'Light Gray']
    ];
    var multiPresets = [
      ['Sky Mist', 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)', '#eff6ff'],
      ['Sunset Pastel', 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 50%, #fce7f3 100%)', '#fff7ed'],
      ['Mint Ocean', 'linear-gradient(180deg, #ecfdf5 0%, #cffafe 100%)', '#ecfdf5'],
      ['Rainbow Soft', 'linear-gradient(135deg, #fef2f2 0%, #fef9c3 28%, #dcfce7 55%, #dbeafe 80%, #f3e8ff 100%)', '#fef2f2'],
      ['Cream Gold', 'linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%)', '#fffbeb'],
      ['Rose Lavender', 'linear-gradient(135deg, #fdf2f8 0%, #ede9fe 100%)', '#fdf2f8']
    ];

    var solidHtml = solidSwatches.map(function (s) {
      return '<button type="button" class="paper-swatch" data-pc="' + s[0] + '" title="' + s[1] + '" style="background:' + s[0] + ';"></button>';
    }).join('');
    var multiHtml = multiPresets.map(function (m) {
      return '<button type="button" class="paper-swatch" data-grad="' + m[1] + '" data-fb="' + m[2] + '" title="' + m[0] + '" style="background:' + m[1] + ';"></button>';
    }).join('');

    EWE.ui.openModal({
      title: '🎨 পেজের রঙ ও মাল্টি-কালার (Page Color)',
      html:
        '<div id="pcPreview" style="height:44px;border-radius:8px;border:1px solid rgba(255,255,255,0.25);display:flex;align-items:center;justify-content:center;color:#111827;font-weight:600;background:' + (curBgCss || curSolid) + ';">পেজের রঙ প্রিভিউ</div>' +
        '<div class="field-group"><label class="field-label">একক ও কাস্টম রঙ (Solid Color)</label>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' + solidHtml + '<input id="pgColorPick" type="color" value="' + curSolid + '" style="width:40px;height:34px;border:none;background:transparent;" title="কাস্টম একক রঙ" /></div>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">মাল্টি-কালার রেডিমেড (Multi-Color Gradient)</label>' +
          '<div class="paper-swatch-row">' + multiHtml + '</div>' +
        '</div>' +
        '<div class="field-group" style="padding:8px;border:1px solid rgba(255,255,255,0.12);border-radius:8px;">' +
          '<label class="field-label">নিজের মতো ২/৩ রঙের মাল্টি-কালার বানান:</label>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<label class="checkbox-inline">C1 <input id="pgGradC1" type="color" value="#eff6ff" /></label>' +
            '<label class="checkbox-inline">C2 <input id="pgGradC2" type="color" value="#fce7f3" /></label>' +
            '<label class="checkbox-inline"><input id="pgGradUseC3" type="checkbox" /> C3 <input id="pgGradC3" type="color" value="#fef9c3" /></label>' +
            '<select id="pgGradDir" class="form-select" style="padding:4px 6px;font-size:12px;">' +
              '<option value="180deg">উপর → নিচ</option>' +
              '<option value="90deg">বাম → ডান</option>' +
              '<option value="135deg">কোনা-কুণি</option>' +
            '</select>' +
          '</div>' +
        '</div>',
      buttons: [
        {
          label: 'Apply Page Color',
          className: 'btn btn-primary',
          onClick: function () {
            if (mode === 'multi') {
              ps.pageBgCss = curBgCss;
              ps.pageColor = curSolid;
            } else {
              ps.pageBgCss = '';
              ps.pageColor = curSolid;
            }
            EWE.ui.closeModal();
            syncUiFromDoc();
            EWE.doc.markDirty('Page Color');
            EWE.pagination.renderDocument(false);
          }
        },
        {
          label: 'Reset White',
          className: 'btn',
          onClick: function () {
            ps.pageBgCss = '';
            ps.pageColor = '#ffffff';
            EWE.ui.closeModal();
            syncUiFromDoc();
            EWE.doc.markDirty('Reset White Paper');
            EWE.pagination.renderDocument(false);
          }
        }
      ],
      onMount: function (body) {
        var preview = body.querySelector('#pcPreview');
        var solidInp = body.querySelector('#pgColorPick');
        var c1 = body.querySelector('#pgGradC1');
        var c2 = body.querySelector('#pgGradC2');
        var c3 = body.querySelector('#pgGradC3');
        var useC3 = body.querySelector('#pgGradUseC3');
        var dir = body.querySelector('#pgGradDir');

        body.querySelectorAll('.paper-swatch[data-pc]').forEach(function (b) {
          b.addEventListener('click', function () {
            mode = 'solid';
            curSolid = b.dataset.pc;
            curBgCss = '';
            solidInp.value = curSolid;
            preview.style.background = curSolid;
          });
        });

        solidInp.addEventListener('input', function () {
          mode = 'solid';
          curSolid = solidInp.value;
          curBgCss = '';
          preview.style.background = curSolid;
        });

        body.querySelectorAll('.paper-swatch[data-grad]').forEach(function (b) {
          b.addEventListener('click', function () {
            mode = 'multi';
            curBgCss = b.dataset.grad;
            curSolid = b.dataset.fb || '#ffffff';
            preview.style.background = curBgCss;
          });
        });

        var updateCustomGrad = function () {
          mode = 'multi';
          curSolid = c1.value;
          curBgCss = useC3.checked
            ? ('linear-gradient(' + dir.value + ', ' + c1.value + ' 0%, ' + c2.value + ' 50%, ' + c3.value + ' 100%)')
            : ('linear-gradient(' + dir.value + ', ' + c1.value + ' 0%, ' + c2.value + ' 100%)');
          preview.style.background = curBgCss;
        };
        [c1, c2, c3, useC3, dir].forEach(function (el) {
          el.addEventListener('input', updateCustomGrad);
          el.addEventListener('change', updateCustomGrad);
        });
      }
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
    byId('btnEditHeader').addEventListener('click', function () {
      EWE.pagination.toggleHeader();
      syncUiFromDoc();
    });
    byId('btnEditFooter').addEventListener('click', function () {
      EWE.pagination.toggleFooter();
      syncUiFromDoc();
    });
    byId('btnPageNumSetup').addEventListener('click', openPageNumberModal);
    byId('btnHeaderFooterSetup').addEventListener('click', openHeaderFooterModal);
    byId('btnColumnsSetup').addEventListener('click', openColumnsModal);
    byId('btnInsertSideBlocks').addEventListener('click', openSideBlocksModal);
    byId('btnPageBorder').addEventListener('click', openPageBorderModal);
    byId('btnPageColor').addEventListener('click', openPageColorModal);
    byId('btnWatermark').addEventListener('click', openWatermarkModal);
  }

  EWE.layout = {
    init: init,
    syncUiFromDoc: syncUiFromDoc,
    openPageNumberModal: openPageNumberModal
  };
})(window);
