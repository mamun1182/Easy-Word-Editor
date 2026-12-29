/* ==========================================================================
   EASY WORD EDITOR - Native OpenXML (.docx) Export & Import Engine
   Preserves Margins, Left & Right Margin Notes, Page Color,
   3-Slot Header/Footer (Left/Center/Right), Page Number, Lines & Stamp Gap
   Shared Namespace: window.EWE.docx
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  function mmToTwip(mm) {
    return Math.round(Number(mm || 0) * 56.6929);
  }

  function dataUrlToUint8Array(dataUrl) {
    try {
      var parts = String(dataUrl).split(',');
      var b64 = parts.length > 1 ? parts[1] : parts[0];
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    } catch (e) {
      return null;
    }
  }

  function normalizeHexColor(val) {
    if (!val) return undefined;
    var s = String(val).trim();
    if (s.indexOf('#') === 0) {
      var hex = s.slice(1);
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      return /^[0-9a-fA-F]{6}$/.test(hex) ? hex : undefined;
    }
    var m = s.match(/rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)/i);
    if (m) {
      return [Number(m[1]), Number(m[2]), Number(m[3])].map(function (v) {
        return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2);
      }).join('');
    }
    return undefined;
  }

  function mapAlignment(cssAlign, AlignmentType) {
    var a = String(cssAlign || '').toLowerCase();
    if (a === 'center') return AlignmentType.CENTER;
    if (a === 'right') return AlignmentType.RIGHT;
    if (a === 'justify') return AlignmentType.JUSTIFIED;
    return AlignmentType.LEFT;
  }

  function parseInlineRuns(node, inherited, docx) {
    var runs = [];
    var TextRun = docx.TextRun;
    var ImageRun = docx.ImageRun;
    var style = Object.assign({}, inherited || {});

    if (node.nodeType === 3) {
      var text = (node.textContent || '').replace(/\u200B/g, '');
      if (text) {
        runs.push(new TextRun({
          text: text,
          bold: !!style.bold,
          italics: !!style.italics,
          underline: style.underline ? {} : undefined,
          strike: !!style.strike,
          subScript: !!style.subScript,
          superScript: !!style.superScript,
          font: style.font || 'Kalpurush',
          size: style.sizeHalfPt || 28,
          color: style.color || undefined
        }));
      }
      return runs;
    }

    if (node.nodeType !== 1) return runs;
    if (node.classList && node.classList.contains('ewe-obj-handle')) return runs;

    var tag = node.tagName.toUpperCase();
    if (tag === 'BR') {
      runs.push(new TextRun({ break: 1 }));
      return runs;
    }

    if (tag === 'IMG') {
      var bytes = dataUrlToUint8Array(node.src);
      if (bytes) {
        var w = Math.min(480, Math.max(80, node.naturalWidth ? Math.min(420, node.naturalWidth) : 260));
        var h = node.naturalHeight && node.naturalWidth ? Math.round(w * (node.naturalHeight / node.naturalWidth)) : 180;
        try {
          runs.push(new ImageRun({
            data: bytes,
            transformation: { width: w, height: h },
            type: node.src.indexOf('image/jpeg') !== -1 ? 'jpg' : 'png'
          }));
        } catch (e) {
          runs.push(new ImageRun({ data: bytes, transformation: { width: w, height: h } }));
        }
      }
      return runs;
    }

    if (tag === 'B' || tag === 'STRONG') style.bold = true;
    if (tag === 'I' || tag === 'EM') style.italics = true;
    if (tag === 'U') style.underline = true;
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') style.strike = true;
    if (tag === 'SUB') style.subScript = true;
    if (tag === 'SUP') style.superScript = true;

    if (node.style) {
      if (node.style.fontWeight === 'bold' || Number(node.style.fontWeight) >= 600) style.bold = true;
      if (node.style.fontStyle === 'italic') style.italics = true;
      if (node.style.textDecoration && node.style.textDecoration.indexOf('underline') !== -1) style.underline = true;
      if (node.style.fontFamily) style.font = node.style.fontFamily.split(',')[0].replace(/['"]/g, '').trim();
      if (node.style.fontSize && node.style.fontSize.indexOf('pt') !== -1) {
        var pt = parseFloat(node.style.fontSize);
        if (!isNaN(pt)) style.sizeHalfPt = Math.round(pt * 2);
      }
      var parsedCol = normalizeHexColor(node.style.color);
      if (parsedCol) style.color = parsedCol;
    }

    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      runs = runs.concat(parseInlineRuns(child, style, docx));
    });
    return runs;
  }

  function convertTableElement(tblEl, baseStyle, docx) {
    var rows = [];
    Array.prototype.slice.call(tblEl.rows || []).forEach(function (tr) {
      var cells = [];
      Array.prototype.slice.call(tr.cells || []).forEach(function (td) {
        var innerRuns = parseInlineRuns(td, baseStyle, docx);
        cells.push(new docx.TableCell({
          columnSpan: td.colSpan > 1 ? td.colSpan : undefined,
          children: [new docx.Paragraph({
            children: innerRuns.length ? innerRuns : [new docx.TextRun('')],
            alignment: mapAlignment(td.style.textAlign, docx.AlignmentType)
          })]
        }));
      });
      if (cells.length) rows.push(new docx.TableRow({ children: cells }));
    });
    return new docx.Table({ rows: rows, width: { size: 100, type: docx.WidthType.PERCENTAGE } });
  }

  function htmlToDocxChildren(html, docModel, docx) {
    var wrapper = global.document.createElement('div');
    wrapper.innerHTML = html || '<p></p>';
    var defaultFont = (docModel.defaultFont || 'Kalpurush').split(',')[0].replace(/['"]/g, '').trim();
    var baseStyle = { font: defaultFont, sizeHalfPt: Math.round((docModel.defaultFontSizePt || 14) * 2) };

    var children = [];
    var ps = docModel.pageSetup;
    if (ps.stampGapMm > 0) {
      children.push(new docx.Paragraph({
        children: [new docx.TextRun('')],
        spacing: { before: mmToTwip(ps.stampGapMm) }
      }));
    }

    Array.prototype.slice.call(wrapper.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var cleanTxt = (node.textContent || '').replace(/\u200B/g, '');
        if (cleanTxt && cleanTxt.trim()) {
          children.push(new docx.Paragraph({
            children: [new docx.TextRun({ text: cleanTxt, font: baseStyle.font, size: baseStyle.sizeHalfPt })]
          }));
        }
        return;
      }
      if (node.nodeType !== 1) return;

      var tag = node.tagName.toUpperCase();
      if (node.classList && node.classList.contains('ewe-page-break-marker')) {
        children.push(new docx.Paragraph({ children: [new docx.PageBreak()] }));
        return;
      }
      if (node.classList && node.classList.contains('ewe-line-box')) {
        var lnColor = normalizeHexColor(node.dataset.color || '#111827') || '111827';
        var lnThick = Math.max(4, Math.round(Number(node.dataset.thickness || 1.5) * 6));
        children.push(new docx.Paragraph({
          border: {
            bottom: {
              style: (docx.BorderStyle && docx.BorderStyle.SINGLE) || 'single',
              size: lnThick,
              color: lnColor
            }
          },
          children: [new docx.TextRun('')]
        }));
        return;
      }
      if (tag === 'TABLE') {
        children.push(convertTableElement(node, baseStyle, docx));
        return;
      }
      if (tag === 'UL' || tag === 'OL') {
        Array.prototype.slice.call(node.querySelectorAll('li')).forEach(function (li, idx) {
          var prefix = tag === 'OL' ? (idx + 1) + '. ' : '• ';
          var runs = [new docx.TextRun({ text: prefix, font: baseStyle.font, size: baseStyle.sizeHalfPt })]
            .concat(parseInlineRuns(li, baseStyle, docx));
          children.push(new docx.Paragraph({ children: runs }));
        });
        return;
      }

      var heading = undefined;
      if (tag === 'H1') heading = docx.HeadingLevel.HEADING_1;
      if (tag === 'H2') heading = docx.HeadingLevel.HEADING_2;
      if (tag === 'H3') heading = docx.HeadingLevel.HEADING_3;

      var paraRuns = parseInlineRuns(node, baseStyle, docx);
      children.push(new docx.Paragraph({
        heading: heading,
        alignment: mapAlignment(node.style && node.style.textAlign, docx.AlignmentType),
        children: paraRuns.length ? paraRuns : [new docx.TextRun('')]
      }));
    });

    if (children.length === 0) {
      children.push(new docx.Paragraph({ children: [new docx.TextRun('')] }));
    }
    return children;
  }

  function buildPageNumberRuns(docxLib) {
    return [
      new docxLib.TextRun('Page '),
      new docxLib.TextRun({ children: [docxLib.PageNumber.CURRENT] }),
      new docxLib.TextRun(' of '),
      new docxLib.TextRun({ children: [docxLib.PageNumber.TOTAL_PAGES] })
    ];
  }

  function buildThreeSlotHfTable(docxLib, leftTxt, centerTxt, rightTxt, pnEnabled, pnCol) {
    var none = { style: (docxLib.BorderStyle && docxLib.BorderStyle.NONE) || 'none', size: 0, color: 'auto' };
    var noBorders = { top: none, bottom: none, left: none, right: none };

    var makeCell = function (txt, colKey, align) {
      var runs = [];
      if (txt) runs.push(new docxLib.TextRun({ text: txt, size: 20, color: '4b5563' }));
      if (pnEnabled && pnCol === colKey) {
        if (runs.length) runs.push(new docxLib.TextRun('  '));
        runs = runs.concat(buildPageNumberRuns(docxLib));
      }
      return new docxLib.TableCell({
        borders: noBorders,
        width: { size: 33, type: docxLib.WidthType.PERCENTAGE },
        children: [new docxLib.Paragraph({
          alignment: align,
          children: runs.length ? runs : [new docxLib.TextRun('')]
        })]
      });
    };

    return new docxLib.Table({
      width: { size: 100, type: docxLib.WidthType.PERCENTAGE },
      borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
      rows: [
        new docxLib.TableRow({
          children: [
            makeCell(leftTxt, 'left', docxLib.AlignmentType.LEFT),
            makeCell(centerTxt, 'center', docxLib.AlignmentType.CENTER),
            makeCell(rightTxt, 'right', docxLib.AlignmentType.RIGHT)
          ]
        })
      ]
    });
  }

  function exportDocx() {
    var docxLib = global.docx;
    if (!docxLib || !docxLib.Document || !docxLib.Packer) {
      EWE.ui.showToast('DOCX লাইব্রেরি লোড হয়নি');
      return;
    }

    EWE.doc.syncFromDom();
    var docModel = EWE.doc.getCurrent();
    var ps = docModel.pageSetup;
    var isLand = ps.orientation === 'landscape';
    var wMm = isLand ? ps.heightMm : ps.widthMm;
    var hMm = isLand ? ps.widthMm : ps.heightMm;

    var pn = ps.pageNumber || { enabled: false, position: 'bottom-right' };
    var pnPos = pn.position || 'bottom-right';
    var pnTop = pn.enabled && pnPos.indexOf('top-') === 0;
    var pnBot = pn.enabled && pnPos.indexOf('bottom-') === 0;
    var pnCol = pnPos.split('-')[1] || 'right';

    var hActive = !!ps.headerEnabled;
    var hL = hActive ? (ps.headerLeft || ps.headerText || '') : '';
    var hC = hActive ? (ps.headerCenter || '') : '';
    var hR = hActive ? (ps.headerRight || '') : '';
    var hasHeader = !!(hL || hC || hR || pnTop);
    var headerObj = hasHeader ? new docxLib.Header({
      children: [buildThreeSlotHfTable(docxLib, hL, hC, hR, pnTop, pnCol)]
    }) : undefined;

    var fActive = !!ps.footerEnabled;
    var fL = fActive ? (ps.footerLeft || ps.footerText || '') : '';
    var fC = fActive ? (ps.footerCenter || '') : '';
    var fR = fActive ? (ps.footerRight || '') : '';
    var hasFooter = !!(fL || fC || fR || pnBot);
    var footerObj = hasFooter ? new docxLib.Footer({
      children: [buildThreeSlotHfTable(docxLib, fL, fC, fR, pnBot, pnCol)]
    }) : undefined;

    var bgHex = (ps.pageColor && ps.pageColor.toLowerCase() !== '#ffffff')
      ? ps.pageColor.replace('#', '')
      : undefined;

    var bodyChildren = htmlToDocxChildren(docModel.contentHtml, docModel, docxLib);
    if (ps.rightMarginText && ps.rightMarginText.trim()) {
      bodyChildren.unshift(new docxLib.Paragraph({
        alignment: docxLib.AlignmentType.RIGHT,
        children: [new docxLib.TextRun({ text: '[Right Margin] ' + ps.rightMarginText.trim(), italics: true, size: 20, color: '4b5563' })]
      }));
    }
    if (ps.leftMarginText && ps.leftMarginText.trim()) {
      bodyChildren.unshift(new docxLib.Paragraph({
        children: [new docxLib.TextRun({ text: '[Left Margin] ' + ps.leftMarginText.trim(), italics: true, size: 20, color: '4b5563' })]
      }));
    }

    var docxDocument = new docxLib.Document({
      background: bgHex ? { color: bgHex } : undefined,
      sections: [
        {
          properties: {
            page: {
              size: { width: mmToTwip(wMm), height: mmToTwip(hMm) },
              margin: {
                top: mmToTwip(ps.margins.top),
                bottom: mmToTwip(ps.margins.bottom),
                left: mmToTwip(Number(ps.margins.left) + Number(ps.margins.gutter || 0)),
                right: mmToTwip(ps.margins.right)
              }
            }
          },
          headers: headerObj ? { default: headerObj } : undefined,
          footers: footerObj ? { default: footerObj } : undefined,
          children: bodyChildren
        }
      ]
    });

    EWE.ui.showToast('MS Word (.docx) তৈরি হচ্ছে...');
    docxLib.Packer.toBlob(docxDocument).then(function (blob) {
      var safeName = (docModel.title || 'document').replace(/[\\/:*?"<>|]/g, '_') + '.docx';
      var mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      return EWE.storage.saveExportFile(blob, safeName, mime, 'Word');
    }).then(function (res) {
      EWE.ui.showToast('সেভ হয়েছে: ' + (res.path || 'Documents/EASY WORD EDITOR/Word'));
    }).catch(function (err) {
      EWE.ui.showToast('DOCX Export ত্রুটি: ' + (err && err.message ? err.message : 'Error'));
    });
  }

  function importDocxFile(arrayBuffer, fileName) {
    if (!global.mammoth || typeof global.mammoth.convertToHtml !== 'function') {
      EWE.ui.showToast('Mammoth DOCX ইমপোর্ট লাইব্রেরি পাওয়া যায়নি');
      return;
    }
    EWE.ui.showToast('.docx ফাইল পড়া হচ্ছে...');
    global.mammoth.convertToHtml({ arrayBuffer: arrayBuffer }).then(function (result) {
      var cleanTitle = String(fileName || 'Imported Document').replace(/\.docx$/i, '');
      var doc = EWE.doc.createDefaultDocument({
        title: cleanTitle,
        contentHtml: result.value || '<p><br></p>',
        defaultFont: EWE.app.getSettings().defaultFont
      });
      EWE.app.openDocumentInEditor(doc);
      EWE.ui.showToast('DOCX ইমপোর্ট সফল হয়েছে (সেভ করতে 💾 Save চাপুন)');
    }).catch(function (err) {
      EWE.ui.showToast('DOCX ইমপোর্ট ব্যর্থ: ' + (err && err.message ? err.message : 'Invalid file'));
    });
  }

  function triggerImportDocx() {
    var inp = global.document.getElementById('hiddenDocxInput');
    if (!inp) return;
    inp.onchange = function () {
      var file = inp.files && inp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { importDocxFile(reader.result, file.name); };
      reader.readAsArrayBuffer(file);
      inp.value = '';
    };
    inp.click();
  }

  function init() {
    var expBtn = global.document.getElementById('btnExportDocx');
    var impBtn = global.document.getElementById('btnImportDocx');
    if (expBtn) expBtn.addEventListener('click', exportDocx);
    if (impBtn) impBtn.addEventListener('click', triggerImportDocx);
  }

  EWE.docx = {
    init: init,
    exportDocx: exportDocx,
    importDocxFile: importDocxFile,
    triggerImportDocx: triggerImportDocx
  };
})(window);
