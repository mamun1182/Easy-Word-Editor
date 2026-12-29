/* ==========================================================================
   EASY WORD EDITOR - Home Tab Formatting, Bulletproof Selection, Caret Exit
   & Upgraded MS-Word Style WordArt Studio
   Shared Namespace: window.EWE.formatting
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    currentSizePt: 14,
    painterStyle: null,
    holdTimer: null,
    holdInterval: null
  };

  var QUICK_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 48, 72];

  function isNodeInEditor(node) {
    if (!node) return false;
    var el = node.nodeType === 1 ? node : node.parentElement;
    return !!(el && el.closest && el.closest('.doc-page-body, .doc-hf-slot, .doc-left-margin-note'));
  }

  function ensureActiveSelection() {
    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount > 0 && isNodeInEditor(sel.anchorNode)) {
      return sel;
    }

    var saved = EWE.doc.getSavedRange ? EWE.doc.getSavedRange() : null;
    var backupRange = null;
    if (saved && saved.startContainer && global.document.contains(saved.startContainer)) {
      backupRange = saved.cloneRange();
    }

    var body = EWE.doc.getActivePageBody();
    if (body) {
      if (global.document.activeElement !== body) {
        body.focus();
      }
      if (backupRange) {
        sel = global.getSelection && global.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(backupRange);
          EWE.doc.saveSelection();
          return sel;
        }
      }
    }
    return global.getSelection && global.getSelection();
  }

  function moveCaretOutsideInlineTags(tagList) {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    var range = sel.getRangeAt(0);
    if (!range.collapsed) return;

    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    var body = el && el.closest && el.closest('.doc-page-body, .doc-hf-slot, .doc-left-margin-note');
    if (!body) return;

    var topTag = null;
    var cur = el;
    while (cur && cur !== body) {
      if (cur.nodeType === 1 && tagList.indexOf(cur.tagName.toUpperCase()) !== -1) {
        topTag = cur;
      }
      cur = cur.parentElement;
    }
    if (!topTag || !topTag.parentNode) return;

    var afterRange = global.document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEndAfter(topTag);
    var tailFrag = afterRange.extractContents();

    var zwsp = global.document.createTextNode('\u200B');
    if (topTag.nextSibling) {
      topTag.parentNode.insertBefore(zwsp, topTag.nextSibling);
    } else {
      topTag.parentNode.appendChild(zwsp);
    }

    var tailText = (tailFrag.textContent || '').replace(/\u200B/g, '');
    if (tailText.length > 0 && zwsp.parentNode) {
      if (zwsp.nextSibling) zwsp.parentNode.insertBefore(tailFrag, zwsp.nextSibling);
      else zwsp.parentNode.appendChild(tailFrag);
    }
    if (!(topTag.textContent || '').replace(/\u200B/g, '').trim() && !topTag.querySelector('img,br')) {
      topTag.remove();
    }

    var nr = global.document.createRange();
    nr.setStart(zwsp, 1);
    nr.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nr);
  }

  function execFormat(cmd, value) {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) {
      EWE.ui.showToast('ডকুমেন্টটি Read-Only লক করা আছে');
      return;
    }

    var sel = ensureActiveSelection();
    var wasCollapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
    var prevState = false;
    try { prevState = global.document.queryCommandState(cmd); } catch (e) {}

    try {
      global.document.execCommand(cmd, false, value !== undefined ? value : null);
    } catch (e) {}

    if (wasCollapsed && (cmd === 'bold' || cmd === 'italic' || cmd === 'underline')) {
      var nowState = false;
      try { nowState = global.document.queryCommandState(cmd); } catch (e) {}
      if (prevState && nowState) {
        if (cmd === 'bold') moveCaretOutsideInlineTags(['B', 'STRONG']);
        if (cmd === 'italic') moveCaretOutsideInlineTags(['I', 'EM']);
        if (cmd === 'underline') moveCaretOutsideInlineTags(['U']);
      }
    }

    EWE.doc.saveSelection();
    EWE.doc.markDirty('Format: ' + cmd);
    refreshToolbarState();
    EWE.pagination.scheduleReflow();
  }

  function applyBlockAlignment(alignCmd, cssAlign) {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) {
      EWE.ui.showToast('ডকুমেন্টটি Read-Only লক করা আছে');
      return;
    }
    var sel = ensureActiveSelection();
    if (sel && sel.rangeCount > 0) {
      var node = sel.anchorNode;
      var el = node && (node.nodeType === 1 ? node : node.parentElement);
      if (el && el.classList && el.classList.contains('doc-page-body')) {
        try { global.document.execCommand('formatBlock', false, 'P'); } catch (e) {}
      }
    }
    try {
      global.document.execCommand(alignCmd, false, null);
    } catch (e) {}

    var blk = getClosestBlock();
    if (blk) {
      blk.style.textAlign = cssAlign;
    }
    EWE.doc.saveSelection();
    EWE.doc.markDirty('Align: ' + cssAlign);
    refreshToolbarState();
  }

  function clearAllFormatting() {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) return;
    var sel = ensureActiveSelection();
    try {
      global.document.execCommand('removeFormat', false, null);
    } catch (e) {}

    if (sel && sel.rangeCount > 0) {
      var range = sel.getRangeAt(0);
      if (!range.collapsed) {
        var frag = range.extractContents();
        var clean = global.document.createElement('div');
        clean.appendChild(frag);
        clean.querySelectorAll('b,strong,i,em,u,s,strike,del,font').forEach(function (tag) {
          var span = global.document.createElement('span');
          while (tag.firstChild) span.appendChild(tag.firstChild);
          tag.parentNode.replaceChild(span, tag);
        });
        clean.querySelectorAll('*').forEach(function (el) {
          el.style.fontWeight = '';
          el.style.fontStyle = '';
          el.style.textDecoration = '';
          el.style.backgroundColor = '';
          el.style.color = '';
        });
        var outFrag = global.document.createDocumentFragment();
        var firstNode = null, lastNode = null;
        while (clean.firstChild) {
          lastNode = clean.firstChild;
          if (!firstNode) firstNode = lastNode;
          outFrag.appendChild(lastNode);
        }
        range.insertNode(outFrag);
        if (firstNode && lastNode) {
          var nr = global.document.createRange();
          nr.setStartBefore(firstNode);
          nr.setEndAfter(lastNode);
          sel.removeAllRanges();
          sel.addRange(nr);
        }
      } else {
        moveCaretOutsideInlineTags(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'FONT']);
      }
    }
    EWE.doc.saveSelection();
    EWE.doc.markDirty('Clear Formatting');
    refreshToolbarState();
    EWE.pagination.scheduleReflow();
  }

  function wrapSelectionWithSpanStyle(styleObj, className) {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) return;
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0) return;

    var range = sel.getRangeAt(0);
    if (range.collapsed) {
      var block = getClosestBlock();
      if (block) {
        Object.keys(styleObj || {}).forEach(function (k) {
          block.style[k] = styleObj[k];
        });
        if (className) block.classList.add(className);
      } else {
        var spanEmpty = global.document.createElement('span');
        Object.keys(styleObj || {}).forEach(function (k) { spanEmpty.style[k] = styleObj[k]; });
        if (className) spanEmpty.className = className;
        spanEmpty.innerHTML = '&#8203;';
        range.insertNode(spanEmpty);
        range.selectNodeContents(spanEmpty);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } else {
      var span = global.document.createElement('span');
      Object.keys(styleObj || {}).forEach(function (k) {
        span.style[k] = styleObj[k];
      });
      if (className) span.className = className;
      var extracted = range.extractContents();
      span.appendChild(extracted);
      range.insertNode(span);
      range.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    EWE.doc.saveSelection();
    EWE.doc.markDirty('Style');
    refreshToolbarState();
    EWE.pagination.scheduleReflow();
  }

  function getClosestBlock() {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    var node = sel.anchorNode;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return null;
    var blk = el.closest('p, h1, h2, h3, li, blockquote, div.ewe-notice-box, td, th');
    if (blk && !blk.classList.contains('doc-page-body')) return blk;
    return null;
  }

  function setFontSizePt(pt) {
    var clamped = Math.max(8, Math.min(72, Math.round(Number(pt) || 14)));
    state.currentSizePt = clamped;
    var readout = global.document.getElementById('btnFontSizePicker');
    if (readout) readout.textContent = clamped + 'pt';

    var sel = ensureActiveSelection();
    if (sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed) {
      wrapSelectionWithSpanStyle({ fontSize: clamped + 'pt' });
    } else {
      var blk = getClosestBlock();
      if (blk) {
        blk.style.fontSize = clamped + 'pt';
        EWE.doc.markDirty('Font Size ' + clamped + 'pt');
      } else {
        EWE.doc.getCurrent().defaultFontSizePt = clamped;
        EWE.pagination.renderDocument(true);
        EWE.doc.markDirty('Default Font Size');
      }
    }
  }

  function stepFontSize(delta) {
    setFontSizePt(state.currentSizePt + delta);
  }

  function bindHoldStepper(btn, delta) {
    if (!btn) return;
    var stopHold = function () {
      clearTimeout(state.holdTimer);
      clearInterval(state.holdInterval);
    };
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      stepFontSize(delta);
      stopHold();
      state.holdTimer = setTimeout(function () {
        state.holdInterval = setInterval(function () {
          stepFontSize(delta);
        }, 90);
      }, 360);
    });
    btn.addEventListener('pointerup', stopHold);
    btn.addEventListener('pointercancel', stopHold);
    btn.addEventListener('pointerleave', stopHold);
  }

  function openFontSizeModal() {
    EWE.doc.saveSelection();
    var gridHtml = QUICK_SIZES.map(function (sz) {
      return '<button type="button" class="btn btn-sm quick-sz-btn' + (sz === state.currentSizePt ? ' btn-primary' : '') + '" data-sz="' + sz + '">' + sz + 'pt</button>';
    }).join('');

    EWE.ui.openModal({
      title: 'ফন্ট সাইজ (8pt – 72pt)',
      html:
        '<div class="field-group">' +
          '<label class="field-label">স্লাইডার: <strong id="szModalVal">' + state.currentSizePt + 'pt</strong></label>' +
          '<input id="szModalSlider" type="range" min="8" max="72" value="' + state.currentSizePt + '" />' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">' + gridHtml + '</div>',
      buttons: [{ label: 'Done', className: 'btn btn-primary', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        var slider = body.querySelector('#szModalSlider');
        var lbl = body.querySelector('#szModalVal');
        slider.addEventListener('input', function () {
          lbl.textContent = slider.value + 'pt';
          setFontSizePt(slider.value);
        });
        body.querySelectorAll('.quick-sz-btn').forEach(function (b) {
          b.addEventListener('click', function () {
            setFontSizePt(b.dataset.sz);
            EWE.ui.closeModal();
          });
        });
      }
    });
  }

  function applyMultiColor() {
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed) {
      EWE.ui.showToast('প্রথমে যেকোনো লেখা সিলেক্ট করুন');
      return;
    }
    var palette = ['#dc2626', '#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2'];
    var text = sel.toString();
    var html = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === ' ') {
        html += ' ';
      } else {
        var color = palette[i % palette.length];
        html += '<span style="color:' + color + ';font-weight:600;">' + ch.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>';
      }
    }
    execFormat('insertHTML', html);
  }

  function openWordArtModal() {
    EWE.doc.saveSelection();
    var selText = (global.getSelection && global.getSelection().toString()) || 'বাংলা স্টাইলিশ লেখা';
    var presets = [
      ['wordart-gradient', 'Gradient'],
      ['wordart-gold', 'Gold 3D'],
      ['wordart-fire', 'Fire'],
      ['wordart-rainbow', 'Rainbow'],
      ['wordart-3d', 'Blue 3D'],
      ['wordart-neon', 'Neon Glow'],
      ['wordart-outline', 'Outline'],
      ['wordart-emboss', 'Emboss'],
      ['wordart-banner', 'Banner'],
      ['wordart-ribbon', 'Ribbon']
    ];
    var presetBtns = presets.map(function (p, i) {
      return '<button type="button" class="btn btn-sm wa-preset' + (i === 0 ? ' btn-primary' : '') + '" data-cls="' + p[0] + '">' + p[1] + '</button>';
    }).join('');

    EWE.ui.openModal({
      title: '✨ WordArt / স্টাইলিশ লেখা স্টুডিও',
      html:
        '<div id="waPreviewBox" style="background:#ffffff;border-radius:8px;padding:12px;text-align:center;min-height:56px;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
          '<span id="waPreviewSpan" class="wordart-gradient" style="font-size:24pt;">' + selText.replace(/</g, '&lt;') + '</span>' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">টেক্সট লিখুন</label>' +
          '<input id="waText" class="form-input" type="text" value="' + selText.replace(/"/g, '&quot;') + '" />' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">ডিজাইন স্টাইল বেছে নিন</label>' +
          '<div style="display:flex;flex-wrap:wrap;gap:5px;">' + presetBtns + '</div>' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group">' +
            '<label class="field-label">স্টাইলিশ ফন্ট</label>' +
            '<select id="waFont" class="form-select">' +
              '<option value="\'Kalpurush\', sans-serif">Kalpurush</option>' +
              '<option value="\'Tiro Bangla\', serif">Tiro Bangla</option>' +
              '<option value="\'Hind Siliguri\', sans-serif">Hind Siliguri</option>' +
              '<option value="\'Nikosh\', serif">Nikosh</option>' +
              '<option value="\'Courgette\', cursive">Courgette (Cursive)</option>' +
              '<option value="\'Merriweather\', serif">Merriweather</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">সাইজ (pt)</label>' +
            '<input id="waSize" class="form-input" type="number" min="14" max="72" value="26" />' +
          '</div>' +
        '</div>',
      buttons: [
        {
          label: 'Insert WordArt',
          className: 'btn btn-primary',
          onClick: function () {
            var txt = global.document.getElementById('waText').value.trim();
            var cls = global.document.getElementById('waPreviewSpan').className || 'wordart-gradient';
            var font = global.document.getElementById('waFont').value;
            var sz = global.document.getElementById('waSize').value || 26;
            if (!txt) return;
            EWE.ui.closeModal();
            EWE.doc.insertHtmlAtCaret('<span class="' + cls + '" style="font-size:' + sz + 'pt;font-family:' + font + ';">' + txt.replace(/</g, '&lt;') + '</span>&nbsp;');
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        var curCls = 'wordart-gradient';
        var prev = body.querySelector('#waPreviewSpan');
        var txtInp = body.querySelector('#waText');
        var fInp = body.querySelector('#waFont');
        var sInp = body.querySelector('#waSize');
        var syncPrev = function () {
          prev.className = curCls;
          prev.textContent = txtInp.value || 'WordArt';
          prev.style.fontFamily = fInp.value;
          prev.style.fontSize = Math.min(34, Number(sInp.value) || 26) + 'pt';
        };
        [txtInp, fInp, sInp].forEach(function (el) {
          el.addEventListener('input', syncPrev);
          el.addEventListener('change', syncPrev);
        });
        body.querySelectorAll('.wa-preset').forEach(function (b) {
          b.addEventListener('click', function () {
            curCls = b.dataset.cls;
            body.querySelectorAll('.wa-preset').forEach(function (x) {
              x.classList.toggle('btn-primary', x === b);
            });
            syncPrev();
          });
        });
      }
    });
  }

  function toggleFormatPainter() {
    var btn = global.document.getElementById('btnFormatPainter');
    if (state.painterStyle) {
      state.painterStyle = null;
      if (btn) btn.classList.remove('active');
      EWE.ui.showToast('Format Painter বন্ধ করা হয়েছে');
      return;
    }
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0) {
      EWE.ui.showToast('যে লেখার স্টাইল কপি করতে চান সেখানে ট্যাপ করুন');
      return;
    }
    var node = sel.anchorNode;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el) return;
    var cs = global.getComputedStyle(el);
    state.painterStyle = {
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      fontStyle: cs.fontStyle,
      color: cs.color,
      backgroundColor: cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : '',
      textDecoration: cs.textDecorationLine
    };
    if (btn) btn.classList.add('active');
    EWE.ui.showToast('স্টাইল কপি হয়েছে! এবার অন্য লেখা সিলেক্ট করে ছাড়ুন');

    var container = global.document.getElementById('pagesContainer');
    var applyOnce = function () {
      if (!state.painterStyle) return;
      var curSel = global.getSelection();
      if (curSel && !curSel.isCollapsed) {
        wrapSelectionWithSpanStyle(state.painterStyle);
        state.painterStyle = null;
        if (btn) btn.classList.remove('active');
        container.removeEventListener('mouseup', applyOnce);
        container.removeEventListener('touchend', applyOnce);
      }
    };
    container.addEventListener('mouseup', applyOnce);
    container.addEventListener('touchend', applyOnce);
  }

  function changeSelectionCase() {
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed) {
      EWE.ui.showToast('ইংরেজি লেখা সিলেক্ট করুন');
      return;
    }
    var txt = sel.toString();
    var next = txt;
    if (txt === txt.toUpperCase()) {
      next = txt.toLowerCase();
    } else if (txt === txt.toLowerCase()) {
      next = txt.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    } else {
      next = txt.toUpperCase();
    }
    execFormat('insertText', next);
  }

  function convertSelectionDigits() {
    var sel = ensureActiveSelection();
    if (!sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed) {
      EWE.ui.showToast('সংখ্যা রূপান্তর করতে লেখা সিলেক্ট করুন');
      return;
    }
    var txt = sel.toString();
    var hasEn = /[0-9]/.test(txt);
    var converted = hasEn ? EWE.avro.toBanglaDigits(txt) : EWE.avro.toEnglishDigits(txt);
    execFormat('insertText', converted);
  }

  function openLineSpacingModal() {
    EWE.doc.saveSelection();
    var blk = getClosestBlock();
    var curLh = (blk && blk.style.lineHeight) || '1.45';
    var curBefore = (blk && parseInt(blk.style.marginTop || '0', 10)) || 0;
    var curAfter = (blk && parseInt(blk.style.marginBottom || '6', 10)) || 6;

    EWE.ui.openModal({
      title: 'Line & Paragraph Spacing',
      html:
        '<div class="field-group">' +
          '<label class="field-label">Line Spacing</label>' +
          '<select id="lsSelect" class="form-select">' +
            '<option value="1.0">1.0 (Single)</option>' +
            '<option value="1.15">1.15</option>' +
            '<option value="1.35">1.35</option>' +
            '<option value="1.5">1.5</option>' +
            '<option value="2.0">2.0 (Double)</option>' +
            '<option value="custom">Custom</option>' +
          '</select>' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label">Custom Line Height</label>' +
          '<input id="lsCustom" class="form-input" type="number" step="0.05" min="0.8" max="4" value="' + curLh + '" />' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Before (pt)</label><input id="lsBefore" class="form-input" type="number" min="0" max="60" value="' + curBefore + '" /></div>' +
          '<div class="field-group"><label class="field-label">After (pt)</label><input id="lsAfter" class="form-input" type="number" min="0" max="60" value="' + curAfter + '" /></div>' +
        '</div>',
      buttons: [
        {
          label: 'Apply',
          className: 'btn btn-primary',
          onClick: function () {
            var val = global.document.getElementById('lsSelect').value;
            var lh = val === 'custom' ? global.document.getElementById('lsCustom').value : val;
            var b = global.document.getElementById('lsBefore').value || 0;
            var a = global.document.getElementById('lsAfter').value || 0;
            EWE.ui.closeModal();
            EWE.doc.restoreSelection();
            var target = getClosestBlock();
            if (target) {
              target.style.lineHeight = String(lh);
              target.style.marginTop = b + 'pt';
              target.style.marginBottom = a + 'pt';
              EWE.doc.markDirty('Line Spacing');
              EWE.pagination.scheduleReflow();
            }
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openIndentTabModal() {
    EWE.doc.saveSelection();
    var blk = getClosestBlock();
    var fl = (blk && parseInt(blk.style.textIndent || '0', 10)) || 0;
    var ml = (blk && parseInt(blk.style.marginLeft || '0', 10)) || 0;
    var mr = (blk && parseInt(blk.style.marginRight || '0', 10)) || 0;

    EWE.ui.openModal({
      title: 'Indent & Tab Stop',
      html:
        '<div class="field-group"><label class="field-label">First Line Indent (px)</label><input id="inFirst" class="form-input" type="number" value="' + fl + '" /></div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Left Indent (px)</label><input id="inLeft" class="form-input" type="number" min="0" value="' + ml + '" /></div>' +
          '<div class="field-group"><label class="field-label">Right Indent (px)</label><input id="inRight" class="form-input" type="number" min="0" value="' + mr + '" /></div>' +
        '</div>' +
        '<button id="btnInsertTabStop" class="btn btn-sm" type="button" style="align-self:flex-start;">↦ Insert Tab Space (4 spaces)</button>',
      buttons: [
        {
          label: 'Apply',
          className: 'btn btn-primary',
          onClick: function () {
            var f = global.document.getElementById('inFirst').value || 0;
            var l = global.document.getElementById('inLeft').value || 0;
            var r = global.document.getElementById('inRight').value || 0;
            EWE.ui.closeModal();
            EWE.doc.restoreSelection();
            var target = getClosestBlock();
            if (target) {
              target.style.textIndent = f + 'px';
              target.style.marginLeft = l + 'px';
              target.style.marginRight = r + 'px';
              EWE.doc.markDirty('Indent');
            }
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelector('#btnInsertTabStop').addEventListener('click', function () {
          EWE.ui.closeModal();
          EWE.doc.insertHtmlAtCaret('&nbsp;&nbsp;&nbsp;&nbsp;');
        });
      }
    });
  }

  function applyNumberListStyle(listStyleType) {
    var sel = ensureActiveSelection();
    if (listStyleType === 'none') {
      execFormat('insertOrderedList');
      return;
    }
    var node = sel && sel.anchorNode;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    var existingOl = el && el.closest && el.closest('ol');
    if (!existingOl) {
      execFormat('insertOrderedList');
      sel = global.getSelection();
      node = sel && sel.anchorNode;
      el = node && (node.nodeType === 1 ? node : node.parentElement);
      existingOl = el && el.closest && el.closest('ol');
    }
    if (existingOl) {
      existingOl.style.listStyleType = listStyleType;
      existingOl.style.paddingLeft = '28px';
      EWE.doc.markDirty('Numbered List');
    }
  }

  function openNumberListModal() {
    EWE.doc.saveSelection();
    EWE.ui.openModal({
      title: 'তালিকা ও নম্বর ধরন নির্বাচন করুন',
      html:
        '<div class="modal-grid-2">' +
          '<button class="btn num-opt" data-lst="bangla-num" type="button">১. ২. ৩. (বাংলা)</button>' +
          '<button class="btn num-opt" data-lst="bangla-paren" type="button">১) ২) ৩) (বাংলা)</button>' +
          '<button class="btn num-opt" data-lst="bangla-alpha" type="button">ক. খ. গ. (বর্ণমালা)</button>' +
          '<button class="btn num-opt" data-lst="decimal" type="button">1. 2. 3. (English)</button>' +
          '<button class="btn num-opt" data-lst="upper-alpha" type="button">A. B. C.</button>' +
          '<button class="btn num-opt" data-lst="lower-alpha" type="button">a. b. c.</button>' +
          '<button class="btn num-opt" data-lst="upper-roman" type="button">I. II. III.</button>' +
          '<button class="btn num-opt" data-lst="lower-roman" type="button">i. ii. iii.</button>' +
          '<button class="btn btn-danger-soft num-opt" data-lst="none" type="button" style="grid-column:1/-1;">✕ নম্বর বন্ধ করুন (Normal Text)</button>' +
        '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.num-opt').forEach(function (b) {
          b.addEventListener('click', function () {
            var style = b.dataset.lst;
            EWE.ui.closeModal();
            applyNumberListStyle(style);
          });
        });
      }
    });
  }

  function insertChecklist() {
    EWE.doc.insertHtmlAtCaret(
      '<ul class="ewe-checklist">' +
        '<li><input type="checkbox" /> <span>কাজ ১</span></li>' +
        '<li><input type="checkbox" /> <span>কাজ ২</span></li>' +
      '</ul><p><br></p>'
    );
  }

  function addCustomFontsToDropdown(fontNames) {
    var selects = [
      global.document.getElementById('selFontFamily'),
      global.document.getElementById('setDefaultFont')
    ];
    selects.forEach(function (sel) {
      if (!sel) return;
      fontNames.forEach(function (name) {
        var val = "'" + name + "', sans-serif";
        var exists = Array.prototype.some.call(sel.options, function (o) { return o.text === name; });
        if (!exists) {
          var opt = global.document.createElement('option');
          opt.value = val;
          opt.textContent = name + ' (Custom)';
          sel.appendChild(opt);
        }
      });
    });
  }

  function triggerInstallCustomFont() {
    var inp = global.document.getElementById('hiddenFontInput');
    if (!inp) return;
    inp.onchange = function () {
      var file = inp.files && inp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        EWE.storage.saveCustomFont(file.name, reader.result).then(function (fontName) {
          addCustomFontsToDropdown([fontName]);
          EWE.ui.showToast('ফন্ট ইনস্টল হয়েছে: ' + fontName);
        }).catch(function () {
          EWE.ui.showToast('ফন্ট ইনস্টল ব্যর্থ হয়েছে');
        });
      };
      reader.readAsDataURL(file);
      inp.value = '';
    };
    inp.click();
  }

  function openFontManagerModal() {
    EWE.ui.openModal({
      title: '🔤 Font Manager',
      html:
        '<p class="muted-note">অফলাইনে Kalpurush, Nikosh, SolaimanLipi, Siyam Rupali, AdorshoLipi, Noto, Times New Roman, Arial, Calibri, Garamond সহ সব ফন্ট বান্ডল করা আছে।</p>' +
        '<p class="muted-note">চাইলে আপনার ফোন থেকে নিজের পছন্দের .TTF / .OTF ফন্ট যোগ করতে পারেন:</p>',
      buttons: [
        {
          label: '+ ফোন থেকে ফন্ট ইনস্টল করুন',
          className: 'btn btn-primary',
          onClick: function () {
            EWE.ui.closeModal();
            triggerInstallCustomFont();
          }
        },
        { label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function refreshToolbarState() {
    var q = function (cmd) {
      try { return global.document.queryCommandState(cmd); } catch (e) { return false; }
    };
    var toggle = function (id, active) {
      var el = global.document.getElementById(id);
      if (el) el.classList.toggle('active', !!active);
    };

    var boldOn = q('bold');
    var italicOn = q('italic');
    var underOn = q('underline');
    var alignL = q('justifyLeft');
    var alignC = q('justifyCenter');
    var alignR = q('justifyRight');
    var alignJ = q('justifyFull');

    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount > 0 && isNodeInEditor(sel.anchorNode)) {
      var el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
      if (el) {
        var cs = global.getComputedStyle(el);
        if (Number(cs.fontWeight) >= 600 || cs.fontWeight === 'bold') boldOn = true;
        if (cs.fontStyle === 'italic') italicOn = true;
        if ((cs.textDecorationLine || '').indexOf('underline') !== -1) underOn = true;
        var ta = cs.textAlign;
        if (ta === 'center') { alignC = true; alignL = alignR = alignJ = false; }
        else if (ta === 'right') { alignR = true; alignL = alignC = alignJ = false; }
        else if (ta === 'justify') { alignJ = true; alignL = alignC = alignR = false; }
      }
    }

    toggle('btnBold', boldOn);
    toggle('btnItalic', italicOn);
    toggle('btnUnderline', underOn);
    toggle('btnStrike', q('strikeThrough'));
    toggle('btnSub', q('subscript'));
    toggle('btnSuper', q('superscript'));
    toggle('btnAlignLeft', alignL);
    toggle('btnAlignCenter', alignC);
    toggle('btnAlignRight', alignR);
    toggle('btnAlignJustify', alignJ);
  }

  function preventToolbarFocusSteal() {
    ['editorRibbon', 'editorTopBar', 'contextHfBar'].forEach(function (barId) {
      var bar = global.document.getElementById(barId);
      if (!bar) return;
      bar.addEventListener('mousedown', function (e) {
        var btn = e.target.closest('button');
        if (btn && btn.id !== 'btnUndo' && btn.id !== 'btnRedo') {
          e.preventDefault();
        }
      });
    });
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    preventToolbarFocusSteal();

    bindHoldStepper(byId('btnFontDec'), -1);
    bindHoldStepper(byId('btnFontInc'), 1);
    byId('btnFontSizePicker').addEventListener('click', openFontSizeModal);

    byId('selFontFamily').addEventListener('change', function (e) {
      wrapSelectionWithSpanStyle({ fontFamily: e.target.value });
    });
    byId('btnOpenFontManager').addEventListener('click', openFontManagerModal);
    byId('btnSettingsInstallFont').addEventListener('click', triggerInstallCustomFont);

    byId('btnBold').addEventListener('click', function () { execFormat('bold'); });
    byId('btnItalic').addEventListener('click', function () { execFormat('italic'); });
    byId('btnUnderline').addEventListener('click', function () { execFormat('underline'); });
    byId('btnDoubleUnderline').addEventListener('click', function () {
      wrapSelectionWithSpanStyle({ textDecoration: 'underline double' });
    });
    byId('btnStrike').addEventListener('click', function () { execFormat('strikeThrough'); });
    byId('btnSub').addEventListener('click', function () { execFormat('subscript'); });
    byId('btnSuper').addEventListener('click', function () { execFormat('superscript'); });

    byId('inpTextColor').addEventListener('input', function (e) {
      execFormat('foreColor', e.target.value);
    });
    byId('inpHighlightColor').addEventListener('input', function (e) {
      execFormat('hiliteColor', e.target.value);
    });
    byId('btnMultiColor').addEventListener('click', applyMultiColor);
    byId('btnOpenWordArt').addEventListener('click', openWordArtModal);
    if (byId('btnInsertWordArt')) {
      byId('btnInsertWordArt').addEventListener('click', openWordArtModal);
    }
    byId('btnFormatPainter').addEventListener('click', toggleFormatPainter);
    byId('btnChangeCase').addEventListener('click', changeSelectionCase);
    byId('btnClearFormat').addEventListener('click', clearAllFormatting);

    byId('selParaStyle').addEventListener('change', function (e) {
      var val = e.target.value;
      if (val === 'title') {
        execFormat('formatBlock', 'H1');
        wrapSelectionWithSpanStyle({ fontSize: '24pt', fontWeight: '700' });
      } else if (val === 'subtitle') {
        execFormat('formatBlock', 'H2');
        wrapSelectionWithSpanStyle({ fontSize: '16pt', color: '#4b5563' });
      } else if (val === 'h1' || val === 'h2' || val === 'h3' || val === 'p') {
        execFormat('formatBlock', val.toUpperCase());
      }
    });

    byId('btnAlignLeft').addEventListener('click', function () { applyBlockAlignment('justifyLeft', 'left'); });
    byId('btnAlignCenter').addEventListener('click', function () { applyBlockAlignment('justifyCenter', 'center'); });
    byId('btnAlignRight').addEventListener('click', function () { applyBlockAlignment('justifyRight', 'right'); });
    byId('btnAlignJustify').addEventListener('click', function () { applyBlockAlignment('justifyFull', 'justify'); });
    byId('btnLineSpacing').addEventListener('click', openLineSpacingModal);
    byId('btnOutdent').addEventListener('click', function () { execFormat('outdent'); });
    byId('btnIndent').addEventListener('click', function () { execFormat('indent'); });
    byId('btnIndentModal').addEventListener('click', openIndentTabModal);

    byId('btnTextDir').addEventListener('click', function () {
      var blk = getClosestBlock();
      if (blk) {
        blk.dir = blk.dir === 'rtl' ? 'ltr' : 'rtl';
        EWE.doc.markDirty('Direction');
      }
    });
    byId('btnConvertDigits').addEventListener('click', convertSelectionDigits);

    byId('btnBulletList').addEventListener('click', function () { execFormat('insertUnorderedList'); });
    byId('btnNumberList').addEventListener('click', openNumberListModal);
    byId('btnChecklist').addEventListener('click', insertChecklist);
  }

  EWE.formatting = {
    init: init,
    execFormat: execFormat,
    setFontSizePt: setFontSizePt,
    stepFontSize: stepFontSize,
    refreshToolbarState: refreshToolbarState,
    addCustomFontsToDropdown: addCustomFontsToDropdown
  };
})(window);
