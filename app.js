:root {
  --primary: #185abd;
  --primary-dark: #103f8a;
  --bg-workspace: #e9edf2;
  --bg-toolbar: #ffffff;
  --bg-card: #ffffff;
  --border: #d0d7de;
  --text: #1f2328;
}

body.theme-green { --primary: #107c41; --primary-dark: #0b5a2e; --bg-workspace: #e6f0ea; }
body.theme-purple { --primary: #6d28d9; --primary-dark: #4c1d95; --bg-workspace: #ede9fe; }
body.theme-crimson { --primary: #b91c1c; --primary-dark: #7f1d1d; --bg-workspace: #fef2f2; }
body.theme-sepia { --primary: #92400e; --primary-dark: #78350f; --bg-workspace: #efe6d5; --bg-toolbar: #faf6ee; --bg-card: #faf6ee; }
body.theme-dark {
  --primary: #2563eb; --primary-dark: #1d4ed8;
  --bg-workspace: #111827; --bg-toolbar: #1f2937; --bg-card: #1f2937;
  --border: #374151; --text: #f3f4f6;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: 'Noto Sans Bengali', 'Hind Siliguri', Arial, sans-serif;
  background: var(--bg-workspace);
  color: var(--text);
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.top-bar {
  background: linear-gradient(135deg, var(--primary), var(--primary-dark));
  color: #fff;
  padding: 6px 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.brand { display: flex; align-items: center; gap: 8px; }
.app-logo { display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.brand-text { display: flex; flex-direction: column; gap: 1px; }
.app-title { font-size: 11px; font-weight: 800; letter-spacing: 0.6px; color: #fde68a; line-height: 1.1; }
.doc-meta { display: flex; align-items: center; gap: 5px; }

#docTitle {
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #fff;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 12px;
  width: 125px;
  font-family: inherit;
}
#docTitle:focus { outline: none; background: rgba(255, 255, 255, 0.28); }
.save-status { font-size: 10px; opacity: 0.9; }

.export-actions { display: flex; gap: 4px; flex-wrap: wrap; }
.btn {
  border: none; padding: 5px 8px; border-radius: 4px;
  cursor: pointer; font-size: 11.5px; font-weight: 600; font-family: inherit;
}
.btn-ghost { background: rgba(255, 255, 255, 0.18); color: #fff; }
.btn-pdf { background: #d93025; color: #fff; }
.btn-word { background: #fff; color: var(--primary); }

.ribbon {
  background: var(--bg-toolbar);
  border-bottom: 1px solid var(--border);
  padding: 5px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.04);
  z-index: 10;
}
.extra-ribbon-rows { display: flex; flex-direction: column; gap: 4px; }
.ribbon.tools-collapsed .extra-ribbon-rows { display: none; }

.ribbon-row { display: flex; align-items: center; gap: 3px; flex-wrap: wrap; }
.mini-sep { width: 1px; height: 18px; background: var(--border); margin: 0 1px; }
.mini-sep-dark { width: 1px; height: 18px; background: #4b5563; margin: 0 2px; }

.ribbon select, .tool-btn {
  height: 26px; border: 1px solid var(--border); background: var(--bg-card);
  border-radius: 4px; padding: 0 5px; font-size: 11.5px; cursor: pointer;
  color: var(--text); font-family: inherit;
}
.ribbon select { max-width: 120px; }
.tool-btn { min-width: 24px; }

.btn-voice, .btn-insert, .btn-table, .btn-stamp, .btn-setup, .btn-guide, .btn-avro, .btn-tools-toggle, .btn-autohide, .btn-shortline {
  height: 26px; border-radius: 4px; padding: 0 6px; font-size: 11px;
  font-weight: 600; cursor: pointer; font-family: inherit;
}

.btn-voice { border: 1px solid #0284c7; background: #e0f2fe; color: #0369a1; }
.btn-voice.listening { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }
.btn-insert { border: 1px solid #d97706; background: #fffbeb; color: #b45309; }
.btn-table { border: 1px solid #0d9488; background: #f0fdfa; color: #0f766e; }
.btn-stamp { border: 1px solid #9333ea; background: #faf5ff; color: #7e22ce; }
.btn-stamp.active { border-color: #d97706; background: #fef3c7; color: #92400e; }
.btn-setup { border: 1px solid var(--primary); background: #eef4ff; color: var(--primary-dark); }
.btn-guide { border: 1px solid var(--border); background: var(--bg-card); color: var(--text); }
.btn-guide.active { border-color: #f59e0b; background: #fef3c7; color: #92400e; }
.btn-tools-toggle { border: 1px solid var(--border); background: var(--bg-card); color: var(--text); }
.btn-autohide { border: 1px solid var(--border); background: var(--bg-card); color: var(--text); }
.btn-autohide.active { border-color: #16a34a; background: #dcfce7; color: #166534; }
.btn-shortline { border: 1px solid var(--primary); background: #eef4ff; color: var(--primary-dark); }

.btn-avro {
  border: 1px solid #999; background: #f5f5f5; color: #111;
  display: inline-flex; align-items: center; gap: 4px;
}
.btn-avro.active { background: #e6f4ea; border-color: #1e8e3e; color: #137333; }
.avro-dot { width: 7px; height: 7px; border-radius: 50%; background: #888; }
.btn-avro.active .avro-dot { background: #1e8e3e; }

.avro-preview {
  font-size: 12px; background: #fff8e1; border: 1px solid #ffe082;
  padding: 2px 6px; border-radius: 4px; color: #5d4037; display: none;
}

.color-label {
  display: inline-flex; align-items: center; gap: 2px; height: 26px;
  border: 1px solid var(--border); border-radius: 4px; padding: 0 4px;
  cursor: pointer; font-size: 11px; font-weight: 700; background: var(--bg-card); color: var(--text);
}
.color-label input[type="color"] { width: 15px; height: 15px; border: none; padding: 0; background: none; cursor: pointer; }
.hl-badge { background: #fff176; color: #000; padding: 0 3px; border-radius: 2px; }

.ctx-toolbar {
  display: none; background: #1f2937; color: #fff; padding: 5px 8px;
  gap: 4px; align-items: center; justify-content: center; flex-wrap: wrap; font-size: 11.5px;
}
.ctx-toolbar.show { display: flex; }
.ctx-toolbar button {
  border: 1px solid #4b5563; background: #374151; color: #fff;
  padding: 3px 7px; border-radius: 4px; font-size: 11px; cursor: pointer; font-family: inherit;
}
.ctx-toolbar .ctx-del { background: #dc2626; border-color: #ef4444; font-weight: 700; }
.line-color-wrap {
  display: inline-flex; align-items: center; gap: 3px; border: 1px solid #4b5563;
  background: #374151; padding: 2px 6px; border-radius: 4px; cursor: pointer; font-size: 11px;
}
.line-color-wrap input[type="color"] { width: 16px; height: 16px; border: none; padding: 0; background: none; cursor: pointer; }

.workspace { flex: 1; overflow: auto; padding: 14px 10px; -webkit-overflow-scrolling: touch; }
.page-zoom-box { margin: 0 auto; position: relative; }
.page-scaler { transform-origin: top left; }

.page {
  --m-top: 25.4mm;
  --m-right: 25.4mm;
  --m-bottom: 25.4mm;
  --m-left: 25.4mm;
  --stamp-h: 0mm;
  position: relative;
  background: #ffffff;
  color: #000000;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  padding: var(--m-top) var(--m-right) var(--m-bottom) var(--m-left);
  font-family: 'Noto Sans Bengali', 'Kalpurush', sans-serif;
  font-size: 12pt;
  line-height: 1.35;
  display: flex;
  flex-direction: column;
}

.page.size-a4.portrait { width: 210mm; min-height: 297mm; }
.page.size-a4.landscape { width: 297mm; min-height: 210mm; }
.page.size-legal.portrait { width: 215.9mm; min-height: 355.6mm; }
.page.size-legal.landscape { width: 355.6mm; min-height: 215.9mm; }
.page.size-letter.portrait { width: 215.9mm; min-height: 279.4mm; }
.page.size-letter.landscape { width: 279.4mm; min-height: 215.9mm; }

.left-margin-handle {
  display: none;
  position: absolute;
  left: calc(var(--m-left) - 13px);
  top: 0;
  bottom: 0;
  width: 26px;
  cursor: ew-resize;
  touch-action: none;
  z-index: 15;
  justify-content: center;
  align-items: flex-start;
  padding-top: 40mm;
}
.page.show-guides .left-margin-handle { display: flex; }
.left-margin-handle::before {
  content: ""; position: absolute; top: 0; bottom: 0; left: 50%; width: 1.5px; background: rgba(59, 130, 246, 0.4);
}
.handle-grip {
  position: relative; background: #2563eb; color: #fff; font-size: 15px; font-weight: 800;
  padding: 6px 3px; border-radius: 6px; box-shadow: 0 2px 6px rgba(0,0,0,0.25); line-height: 1; user-select: none;
}
.left-margin-handle.dragging .handle-grip { background: #d97706; transform: scale(1.15); }

.stamp-spacer { display: none; width: 100%; height: var(--stamp-h); flex-shrink: 0; position: relative; }
.page.stamp-active .stamp-spacer {
  display: flex; align-items: center; justify-content: center;
  border: 1.5px dashed #d97706; background: rgba(254, 243, 199, 0.35); margin-bottom: 6px; border-radius: 6px;
}
.stamp-ui {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  font-size: 12px; color: #92400e; user-select: none; text-align: center; padding: 6px;
}
.stamp-adj-btns { display: flex; gap: 6px; }
.stamp-adj-btns button {
  border: 1px solid #d97706; background: #fffbeb; color: #92400e; border-radius: 4px;
  padding: 3px 8px; font-size: 11px; font-weight: 700; cursor: pointer; font-family: inherit;
}

.exporting-pdf .left-margin-handle { display: none !important; }
.exporting-pdf .stamp-spacer { border: none !important; background: transparent !important; margin-bottom: 0 !important; }
.exporting-pdf .stamp-ui { display: none !important; }

.page-editor p,
.left-margin-note p,
.page-header p,
.footer-editable p { margin: 0; padding: 0; }

.left-margin-note {
  position: absolute; left: 3mm; top: calc(var(--m-top) + var(--stamp-h)); bottom: var(--m-bottom);
  width: calc(var(--m-left) - 6mm); min-width: 10mm;
  font-size: 9pt; line-height: 1.3; outline: none;
  overflow-wrap: break-word; word-wrap: break-word; z-index: 2; padding: 2px;
}

.page-hf { font-size: 9.5pt; color: #374151; outline: none; }
.page-header { padding: 3px 4px; margin-bottom: 6px; }
.page-footer { padding: 3px 4px; margin-top: 8px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.footer-editable { flex: 1; outline: none; min-height: 16px; }
.footer-pagenum { font-size: 9pt; color: #555; white-space: nowrap; }

.page-editor { flex: 1; outline: none; overflow-wrap: break-word; word-wrap: break-word; padding: 2px; }

.page.show-guides .page-editor { border: 1px dashed #93c5fd; }
.page.show-guides .page-header { border: 1px dashed #cbd5e1; }
.page.show-guides .page-footer { border: 1px dashed #cbd5e1; }
.page.show-guides .left-margin-note { border: 1px dashed #fbbf24; background: rgba(254, 243, 199, 0.18); }

.page.show-guides .page-header:empty::before { content: "হেডার (ট্যাপ করে লিখুন)"; color: #9ca3af; font-style: italic; font-size: 8.5pt; }
.page.show-guides .footer-editable:empty::before { content: "ফুটার (ট্যাপ করে লিখুন)"; color: #9ca3af; font-style: italic; font-size: 8.5pt; }
.page.show-guides .left-margin-note:empty::before { content: "বাম মার্জিন (মামলা নং / তারিখ)"; color: #9ca3af; font-style: italic; font-size: 8pt; }

.page:not(.show-guides) .page-header:empty,
.page:not(.show-guides) .page-footer.empty-footer { display: none; }

.exporting-pdf .page-editor,
.exporting-pdf .page-header,
.exporting-pdf .page-footer,
.exporting-pdf .left-margin-note { border: none !important; background: transparent !important; }
.exporting-pdf .page-header:empty,
.exporting-pdf .page-footer.empty-footer { display: none !important; }
.exporting-pdf .page-header:empty::before,
.exporting-pdf .footer-editable:empty::before,
.exporting-pdf .left-margin-note:empty::before { content: "" !important; }

/* ইন্টারঅ্যাক্টিভ দাগ (Line) */
.doc-line-wrap {
  display: inline-block;
  padding: 6px 2px;
  cursor: pointer;
  vertical-align: middle;
  max-width: 100%;
  user-select: none;
}
.doc-line-bar {
  display: block;
  width: 100%;
  height: 0;
  border-bottom: 1.5px solid #000000;
}
.doc-line-wrap.selected-line {
  background: rgba(59, 130, 246, 0.16);
  outline: 1.5px dashed #2563eb;
  border-radius: 3px;
}
.exporting-pdf .doc-line-wrap.selected-line {
  background: transparent !important;
  outline: none !important;
}

.page-editor h1 { font-size: 20pt; margin: 6px 0; }
.page-editor h2 { font-size: 16pt; margin: 5px 0; }
.page-editor h3 { font-size: 13pt; margin: 4px 0; }
.page-editor .doc-title-block { font-size: 24pt; font-weight: 700; margin: 6px 0; }
.page-editor .doc-subtitle-block { font-size: 14pt; color: #555; margin: 3px 0 8px 0; }

.page-editor table { border-collapse: collapse; width: 100%; margin: 8px 0; }
.page-editor td, .page-editor th { border: 1px solid #444; padding: 5px 7px; min-width: 35px; }
.page-editor img { max-width: 100%; height: auto; cursor: pointer; }
.page-editor .callout-box { border: 1.5px solid var(--primary); background: #f0f6ff; padding: 10px 14px; border-radius: 6px; margin: 8px 0; }

.doc-checklist { list-style: none; padding-left: 8px; margin: 6px 0; }
.doc-checklist li { display: flex; align-items: flex-start; gap: 8px; margin: 3px 0; }
.doc-checklist input[type="checkbox"] { margin-top: 4px; transform: scale(1.15); cursor: pointer; }
.doc-checklist li.checked-item { text-decoration: line-through; color: #6b7280; }

.page-break {
  border-top: 2px dashed #9ca3af; text-align: center; color: #6b7280;
  font-size: 11px; margin: 14px 0; padding-top: 3px; user-select: none;
  page-break-after: always; break-after: page;
}
.exporting-pdf .page-break {
  border: none !important; color: transparent !important; height: 0 !important; margin: 0 !important; padding: 0 !important; font-size: 0 !important;
}

.status-bar {
  background: var(--bg-toolbar); border-top: 1px solid var(--border); padding: 4px 10px;
  font-size: 12px; color: var(--text);
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
}
.status-info { display: flex; gap: 8px; opacity: 0.85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.zoom-bar { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.zoom-btn {
  height: 26px; min-width: 28px; border: 1px solid var(--border); background: var(--bg-card);
  color: var(--text); border-radius: 4px; font-size: 13px; font-weight: 700; cursor: pointer; padding: 0 7px; font-family: inherit;
}
.zoom-label { font-size: 12px; min-width: 38px; text-align: center; font-weight: 600; }

.modal-overlay {
  display: none; position: fixed; inset: 0; background: rgba(0, 0, 0, 0.52);
  z-index: 1000; justify-content: center; align-items: center; padding: 14px;
}
.modal-overlay.open { display: flex; }
.modal-card {
  background: var(--bg-card); color: var(--text); border-radius: 10px;
  width: 100%; max-width: 400px; max-height: 90vh; overflow-y: auto;
  box-shadow: 0 12px 32px rgba(0,0,0,0.3);
}
.modal-wide { max-width: 460px; }
.modal-header {
  padding: 12px 16px; border-bottom: 1px solid var(--border);
  display: flex; justify-content: space-between; align-items: center;
  position: sticky; top: 0; background: var(--bg-card); z-index: 2;
}
.modal-header h3 { margin: 0; font-size: 16px; color: var(--primary); }
body.theme-dark .modal-header h3 { color: #93c5fd; }
.modal-close { background: none; border: none; font-size: 24px; cursor: pointer; color: var(--text); line-height: 1; }
.modal-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }

.full-input {
  height: 36px; border: 1px solid var(--border); border-radius: 6px;
  padding: 0 10px; font-size: 14px; font-family: inherit; width: 100%;
  background: var(--bg-card); color: var(--text);
}
.chk-label { display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; }
.find-count { font-size: 12px; color: var(--primary); font-weight: 600; }

.theme-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.theme-card {
  border: 1px solid var(--border); background: var(--bg-card); color: var(--text);
  border-radius: 8px; padding: 10px; font-size: 13px; font-weight: 600;
  cursor: pointer; display: flex; align-items: center; gap: 8px; font-family: inherit;
}
.theme-dot { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }

.visual-table-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; max-width: 240px; }
.vt-cell { height: 28px; border: 1px solid var(--border); border-radius: 3px; background: var(--bg-card); cursor: pointer; }
.vt-cell.active { background: var(--primary); border-color: var(--primary-dark); }
.divider-h { height: 1px; background: var(--border); margin: 4px 0; }

.docs-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
.doc-item {
  border: 1px solid var(--border); border-radius: 8px; padding: 10px;
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
}
.doc-item.active-doc { border-color: var(--primary); background: rgba(24, 90, 189, 0.08); }
.doc-item-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.doc-item-title { font-weight: 700; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.doc-item-date { font-size: 11px; opacity: 0.7; }
.doc-item-actions { display: flex; gap: 4px; flex-shrink: 0; }
.doc-item-actions button {
  border: 1px solid var(--border); background: var(--bg-card); color: var(--text);
  padding: 4px 8px; border-radius: 4px; font-size: 12px; cursor: pointer; font-family: inherit;
}

.insert-section { border: 1px solid var(--border); border-radius: 8px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.insert-title { font-size: 13px; font-weight: 700; }
.art-tools { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.art-tools select {
  height: 30px; border: 1px solid var(--border); border-radius: 5px; padding: 0 6px;
  background: var(--bg-card); color: var(--text); font-family: inherit; font-size: 12px;
}
.art-tools input[type="color"] { width: 32px; height: 30px; border: 1px solid var(--border); border-radius: 4px; padding: 2px; }

.inline-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.inline-controls select, .inline-controls input[type="number"] {
  height: 34px; border: 1px solid var(--border); border-radius: 6px; padding: 0 8px;
  font-family: inherit; font-size: 13px; background: var(--bg-card); color: var(--text);
}
.inline-controls input[type="number"] { width: 65px; }
.file-btn { display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }

.sig-canvas {
  width: 100%; height: 150px; background: #fff; border: 1px dashed #9ca3af;
  border-radius: 6px; touch-action: none; cursor: crosshair;
}
.quick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.quick-btn {
  padding: 8px; border: 1px solid var(--border); background: var(--bg-card); color: var(--text);
  border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; text-align: left;
}
.symbol-grid { display: flex; flex-wrap: wrap; gap: 6px; }
.symbol-grid button {
  width: 34px; height: 32px; border: 1px solid var(--border);
  background: var(--bg-card); color: var(--text); border-radius: 4px; font-size: 15px; cursor: pointer;
}

.form-row { display: flex; flex-direction: column; gap: 4px; }
.form-row label, .margin-grid label { font-size: 12px; font-weight: 600; }
.form-row select, .margin-grid input {
  height: 36px; border: 1px solid var(--border); border-radius: 6px; padding: 0 10px;
  font-size: 14px; font-family: inherit; width: 100%; background: var(--bg-card); color: var(--text);
}
.margin-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.color-presets { display: flex; align-items: center; gap: 8px; }
.color-presets input[type="color"] { width: 36px; height: 32px; border: 1px solid var(--border); border-radius: 4px; padding: 2px; cursor: pointer; }
.swatch { width: 26px; height: 26px; border-radius: 50%; border: 1px solid #aaa; cursor: pointer; }

.modal-footer { padding: 12px 16px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 8px; }
.btn-cancel { background: #e5e7eb; color: #111827; padding: 8px 14px; }
.btn-apply { background: var(--primary); color: #fff; padding: 8px 14px; }

@media print {
  body { background: none; height: auto; overflow: visible; }
  .top-bar, .ribbon, .status-bar, .modal-overlay, .ctx-toolbar, .left-margin-handle, .stamp-ui { display: none !important; }
  .workspace { padding: 0; overflow: visible; }
  .page-zoom-box { width: auto !important; height: auto !important; }
  .page-scaler { transform: none !important; }
  .page {
    box-shadow: none !important; margin: 0 !important;
    padding-top: 0 !important; padding-bottom: 0 !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .doc-line-wrap.selected-line { background: transparent !important; outline: none !important; }
  .stamp-spacer { border: none !important; background: transparent !important; margin-bottom: 0 !important; }
  .page-editor, .page-header, .page-footer, .left-margin-note { border: none !important; background: transparent !important; }
  .page-header:empty, .page-footer.empty-footer { display: none !important; }
  .page-header:empty::before, .footer-editable:empty::before, .left-margin-note:empty::before { content: "" !important; }
  .page-break {
    border: none !important; color: transparent !important; height: 0 !important; margin: 0 !important; padding: 0 !important; font-size: 0 !important;
  }
}
