const ribbonEl = document.getElementById("ribbon");
const btnToggleTools = document.getElementById("btnToggleTools");
const btnAutoHide = document.getElementById("btnAutoHide");

const rulerGrid = document.getElementById("rulerGrid");
const rulerCorner = document.getElementById("rulerCorner");
const topRulerTicks = document.getElementById("topRulerTicks");
const leftRulerTicks = document.getElementById("leftRulerTicks");
const marginDragToast = document.getElementById("marginDragToast");

const pageFrame = document.getElementById("pageFrame");
const page = document.getElementById("page");
const leftMarginNote = document.getElementById("leftMarginNote");
const stampSpaceLabel = document.getElementById("stampSpaceLabel");
const btnStampMenu = document.getElementById("btnStampMenu");
const pageHeaderEl = document.getElementById("pageHeader");
const pageFooterEl = document.getElementById("pageFooter");
const footerTextSpan = document.getElementById("footerTextSpan");
const footerPageNumSpan = document.getElementById("footerPageNumSpan");
const pageZoomBox = document.getElementById("pageZoomBox");
const pageScaler = document.getElementById("pageScaler");
const workspace = document.getElementById("workspace");
const docTitle = document.getElementById("docTitle");
const saveStatus = document.getElementById("saveStatus");
const avroPreview = document.getElementById("avroPreview");
const btnAvroToggle = document.getElementById("btnAvroToggle");
const avroStateText = document.getElementById("avroStateText");
const lineToolbar = document.getElementById("lineToolbar");
const lineColorPicker = document.getElementById("lineColorPicker");
const imgToolbar = document.getElementById("imgToolbar");
const tableToolbar = document.getElementById("tableToolbar");
const btnToggleGuides = document.getElementById("btnToggleGuides");

let avroEnabled = true;
let currentZoom = 1;
let lastWinWidth = window.innerWidth;
let savedRange = null;
let selectedImg = null;
let selectedCell = null;
let selectedLine = null;
let lastActiveEditor = page;

let toolsCollapsed = localStorage.getItem("easyword_tools_collapsed") === "1";
let autoHideTools = localStorage.getItem("easyword_autohide") === "1";
let rulerUnit = localStorage.getItem("easyword_ruler_unit") || "cm";

let docsStore = [];
let activeDocId = null;
let activeFolderTab = "drafts";
let currentPageSize = "a4";
let customPageW = 210;
let customPageH = 297;
let currentOrientation = "portrait";
let currentMargins = { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 };
let currentGutter = 0;
let currentBorder = "none";
let currentLineSpacing = "1.35";
let currentParaBefore = 0;
let currentParaAfter = 0;
let currentFirstIndent = 0;
let showPageNum = false;
let showGuides = true;
let stampEnabled = false;
let stampHeightMm = 95;

workspace.style.touchAction = "pan-x pan-y";
document.execCommand("defaultParagraphSeparator", false, "p");

// ০. টুলবার হাইড
function syncRibbonCollapseUI() {
  ribbonEl.classList.toggle("tools-collapsed", toolsCollapsed);
  btnToggleTools.textContent = toolsCollapsed ? "🔽 টুলস" : "🔼 টুলস";
  btnAutoHide.classList.toggle("active", autoHideTools);
  localStorage.setItem("easyword_tools_collapsed", toolsCollapsed ? "1" : "0");
  localStorage.setItem("easyword_autohide", autoHideTools ? "1" : "0");
}
btnToggleTools.addEventListener("click", () => { toolsCollapsed = !toolsCollapsed; syncRibbonCollapseUI(); });
btnAutoHide.addEventListener("click", () => {
  autoHideTools = !autoHideTools;
  if (autoHideTools) toolsCollapsed = true;
  syncRibbonCollapseUI();
});
syncRibbonCollapseUI();

// ১. থিম
function applyTheme(themeName) {
  document.body.classList.remove("theme-blue", "theme-green", "theme-purple", "theme-crimson", "theme-sepia", "theme-dark");
  if (themeName && themeName !== "blue") document.body.classList.add(`theme-${themeName}`);
  localStorage.setItem("easyword_theme", themeName || "blue");
}
applyTheme(localStorage.getItem("easyword_theme") || "blue");

const themeModal = document.getElementById("themeModal");
document.getElementById("btnThemeMenu").addEventListener("click", () => themeModal.classList.add("open"));
document.getElementById("btnCloseTheme").addEventListener("click", () => themeModal.classList.remove("open"));
document.getElementById("themeGrid").addEventListener("click", (e) => {
  const card = e.target.closest(".theme-card");
  if (!card) return;
  applyTheme(card.dataset.theme);
  themeModal.classList.remove("open");
});

// ২. ফাইল ম্যানেজার ও সেভ মোডাল
function makeNewDocObject(title = "নতুন ডকুমেন্ট", html = "<p>এখানে লেখা শুরু করুন...</p>") {
  return {
    id: "doc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    title, html, leftMarginHtml: "", headerHtml: "", footerHtml: "",
    updatedAt: Date.now(),
    pageSize: "a4", customPageW: 210, customPageH: 297,
    orientation: "portrait",
    margins: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
    gutter: 0, pageColor: "#ffffff", pageBorder: "none",
    lineSpacing: "1.35", paraBefore: 0, paraAfter: 0, firstIndent: 0,
    showPageNum: false, showGuides: true,
    stampEnabled: false, stampHeightMm: 95
  };
}

function initDocsStore() {
  try {
    const raw = localStorage.getItem("easyword_docs_v1");
    if (raw) docsStore = JSON.parse(raw);
  } catch (e) { docsStore = []; }

  if (!Array.isArray(docsStore) || docsStore.length === 0) docsStore = [makeNewDocObject()];
  const lastId = localStorage.getItem("easyword_active_id");
  const found = docsStore.find(d => d.id === lastId);
  openDocById(found ? found.id : docsStore[0].id);
}

function openDocById(id) {
  const doc = docsStore.find(d => d.id === id);
  if (!doc) return;
  activeDocId = doc.id;
  localStorage.setItem("easyword_active_id", activeDocId);

  docTitle.value = doc.title || "নতুন ডকুমেন্ট";
  page.innerHTML = doc.html || "<p><br></p>";
  leftMarginNote.innerHTML = doc.leftMarginHtml || "";
  pageHeaderEl.innerHTML = doc.headerHtml || "";
  footerTextSpan.innerHTML = doc.footerHtml || "";

  currentPageSize = doc.pageSize || "a4";
  customPageW = doc.customPageW || 210;
  customPageH = doc.customPageH || 297;
  currentOrientation = doc.orientation || "portrait";
  currentMargins = doc.margins || { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 };
  currentGutter = doc.gutter || 0;
  currentBorder = doc.pageBorder || "none";
  currentLineSpacing = doc.lineSpacing || "1.35";
  currentParaBefore = doc.paraBefore || 0;
  currentParaAfter = doc.paraAfter || 0;
  currentFirstIndent = doc.firstIndent || 0;
  showPageNum = !!doc.showPageNum;
  showGuides = doc.showGuides !== undefined ? doc.showGuides : true;
  stampEnabled = !!doc.stampEnabled;
  stampHeightMm = doc.stampHeightMm || 95;

  const pColor = doc.pageColor || "#ffffff";
  pageFrame.style.backgroundColor = pColor;
  document.getElementById("pageColor").value = pColor;

  clearLineSelection();
  applyParagraphSpacing();
  applyPageSetup();
  updateStats();
}

function updateFooterEmptyState() {
  const empty = !footerTextSpan.innerText.trim() && !showPageNum;
  pageFooterEl.classList.toggle("empty-footer", empty);
}

function saveDoc() {
  const idx = docsStore.findIndex(d => d.id === activeDocId);
  if (idx === -1) return;

  updateFooterEmptyState();
  docsStore[idx] = {
    ...docsStore[idx],
    title: docTitle.value || "নতুন ডকুমেন্ট",
    html: page.innerHTML,
    leftMarginHtml: leftMarginNote.innerHTML,
    headerHtml: pageHeaderEl.innerHTML,
    footerHtml: footerTextSpan.innerHTML,
    updatedAt: Date.now(),
    pageSize: currentPageSize, customPageW, customPageH,
    orientation: currentOrientation,
    margins: currentMargins, gutter: currentGutter,
    pageColor: document.getElementById("pageColor").value,
    pageBorder: currentBorder,
    lineSpacing: currentLineSpacing,
    paraBefore: currentParaBefore, paraAfter: currentParaAfter, firstIndent: currentFirstIndent,
    showPageNum, showGuides, stampEnabled, stampHeightMm
  };

  try {
    localStorage.setItem("easyword_docs_v1", JSON.stringify(docsStore));
    saveStatus.textContent = "সেভড";
    setTimeout(() => { saveStatus.textContent = "অটো"; }, 900);
  } catch (e) {
    saveStatus.textContent = "মেমোরি পূর্ণ";
  }
}

const saveModal = document.getElementById("saveModal");
const saveModalTitle = document.getElementById("saveModalTitle");

document.getElementById("btnSaveMenu").addEventListener("click", () => {
  saveDoc();
  saveModalTitle.value = docTitle.value.trim() || "নতুন ডকুমেন্ট";
  saveModal.classList.add("open");
});
document.getElementById("btnCloseSaveModal").addEventListener("click", () => saveModal.classList.remove("open"));
document.getElementById("btnSaveDraftOnly").addEventListener("click", () => {
  docTitle.value = saveModalTitle.value.trim() || "নতুন ডকুমেন্ট";
  saveDoc(); saveModal.classList.remove("open");
  alert("প্রজেক্ট ড্রাফট ফোল্ডারে সেভ হয়েছে!");
});
document.getElementById("btnSaveAsWord").addEventListener("click", () => {
  docTitle.value = saveModalTitle.value.trim() || "নতুন ডকুমেন্ট";
  saveDoc(); saveModal.classList.remove("open"); exportWordDoc();
});
document.getElementById("btnSaveAsPdf").addEventListener("click", () => {
  docTitle.value = saveModalTitle.value.trim() || "নতুন ডকুমেন্ট";
  saveDoc(); saveModal.classList.remove("open"); exportPdfDoc();
});

const docsModal = document.getElementById("docsModal");
const docsListEl = document.getElementById("docsList");
const docSearchInput = document.getElementById("docSearchInput");
const draftActionsRow = document.getElementById("draftActionsRow");
const folderHint = document.getElementById("folderHint");

function getBrowserExportsLog(folder) {
  try { return (JSON.parse(localStorage.getItem("easyword_exports_log") || "[]")).filter(x => x.folder === folder); }
  catch (e) { return []; }
}
function addBrowserExportLog(folder, name, sizeBytes) {
  try {
    const all = JSON.parse(localStorage.getItem("easyword_exports_log") || "[]").filter(x => !(x.folder === folder && x.name === name));
    all.unshift({ folder, name, size: sizeBytes, modified: Date.now() });
    localStorage.setItem("easyword_exports_log", JSON.stringify(all.slice(0, 60)));
  } catch (e) {}
}
function removeBrowserExportLog(folder, name) {
  try {
    const all = JSON.parse(localStorage.getItem("easyword_exports_log") || "[]");
    localStorage.setItem("easyword_exports_log", JSON.stringify(all.filter(x => !(x.folder === folder && x.name === name))));
  } catch (e) {}
}
function formatBytes(b) {
  if (!b) return "";
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  return (b / 1048576).toFixed(1) + " MB";
}

function renderDocsList() {
  const q = (docSearchInput.value || "").trim().toLowerCase();
  docsListEl.innerHTML = "";

  if (activeFolderTab === "drafts") {
    draftActionsRow.style.display = "flex";
    folderHint.style.display = "none";
    const sorted = [...docsStore].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const filtered = q ? sorted.filter(d => (d.title || "").toLowerCase().includes(q)) : sorted;
    if (filtered.length === 0) { docsListEl.innerHTML = `<p style="text-align:center;opacity:0.7;">কোনো ড্রাফট পাওয়া যায়নি।</p>`; return; }

    filtered.forEach(d => {
      const item = document.createElement("div");
      item.className = "doc-item" + (d.id === activeDocId ? " active-doc" : "");
      const dt = new Date(d.updatedAt || Date.now()).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      item.innerHTML = `
        <div class="doc-item-info"><span class="doc-item-title">📝 ${d.title || "শিরোনামহীন"}</span><span class="doc-item-date">আপডেট: ${dt}</span></div>
        <div class="doc-item-actions"><button type="button" data-act="open">খুলুন</button><button type="button" data-act="dup">কপি</button><button type="button" data-act="del">মুছুন</button></div>
      `;
      item.querySelector('[data-act="open"]').onclick = () => { openDocById(d.id); docsModal.classList.remove("open"); };
      item.querySelector('[data-act="dup"]').onclick = () => {
        const copy = { ...d, id: makeNewDocObject().id, title: d.title + " (কপি)", updatedAt: Date.now() };
        docsStore.unshift(copy); openDocById(copy.id); renderDocsList();
      };
      item.querySelector('[data-act="del"]').onclick = () => {
        if (docsStore.length <= 1) { alert("অন্তত একটি ডকুমেন্ট থাকতে হবে!"); return; }
        if (!confirm(`"${d.title}" মুছে ফেলবেন?`)) return;
        docsStore = docsStore.filter(x => x.id !== d.id);
        if (activeDocId === d.id) openDocById(docsStore[0].id); else saveDoc();
        renderDocsList();
      };
      docsListEl.appendChild(item);
    });
    return;
  }

  const subFolder = activeFolderTab === "pdf" ? "PDF" : "Word";
  const mimeType = activeFolderTab === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  draftActionsRow.style.display = "none";
  folderHint.style.display = "block";
  folderHint.textContent = `📁 ফোনের মাই ফাইল লোকেশন: Downloads / EasyWordEditor / ${subFolder}`;

  let files = [];
  if (window.AndroidOffice && typeof window.AndroidOffice.listExports === "function") {
    try { files = JSON.parse(window.AndroidOffice.listExports(subFolder) || "[]"); } catch (e) { files = []; }
  } else files = getBrowserExportsLog(subFolder);

  const filtered = q ? files.filter(f => (f.name || "").toLowerCase().includes(q)) : files;
  if (filtered.length === 0) { docsListEl.innerHTML = `<p style="text-align:center;opacity:0.7;">${subFolder} ফোল্ডারে এখনো কোনো ফাইল সেভ করা হয়নি।</p>`; return; }

  filtered.forEach(f => {
    const item = document.createElement("div");
    item.className = "doc-item";
    const dt = new Date(f.modified || Date.now()).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const icon = activeFolderTab === "pdf" ? "📕" : "📘";
    let btnsHtml = "";
    if (window.AndroidOffice && typeof window.AndroidOffice.openExport === "function") {
      if (activeFolderTab === "word") btnsHtml += `<button type="button" data-act="edit">এডিট</button>`;
      btnsHtml += `<button type="button" data-act="view">খুলুন</button><button type="button" data-act="share">শেয়ার</button>`;
    }
    btnsHtml += `<button type="button" data-act="del">মুছুন</button>`;

    item.innerHTML = `
      <div class="doc-item-info"><span class="doc-item-title">${icon} ${f.name}</span><span class="doc-item-date">${dt} • ${formatBytes(f.size)}</span></div>
      <div class="doc-item-actions">${btnsHtml}</div>
    `;
    const viewBtn = item.querySelector('[data-act="view"]');
    if (viewBtn) viewBtn.onclick = () => window.AndroidOffice.openExport(subFolder, f.name, mimeType);
    const shareBtn = item.querySelector('[data-act="share"]');
    if (shareBtn) shareBtn.onclick = () => window.AndroidOffice.shareExport(subFolder, f.name, mimeType);
    const editBtn = item.querySelector('[data-act="edit"]');
    if (editBtn) {
      editBtn.onclick = async () => {
        try {
          const b64 = window.AndroidOffice.readExportBase64(subFolder, f.name);
          if (!b64) { alert("ফাইলটি পড়া যায়নি।"); return; }
          const bin = atob(b64), bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const result = await window.mammoth.convertToHtml({ arrayBuffer: bytes.buffer });
          const nd = makeNewDocObject(f.name.replace(/\.docx$/i, ""), result.value || "<p><br></p>");
          docsStore.unshift(nd); openDocById(nd.id); docsModal.classList.remove("open");
        } catch (err) { alert("Word ফাইল এডিটরে খোলা যায়নি: " + err.message); }
      };
    }
    item.querySelector('[data-act="del"]').onclick = () => {
      if (!confirm(`"${f.name}" তালিকা থেকে মুছবেন?`)) return;
      if (window.AndroidOffice && typeof window.AndroidOffice.deleteExport === "function") window.AndroidOffice.deleteExport(subFolder, f.name);
      else removeBrowserExportLog(subFolder, f.name);
      renderDocsList();
    };
    docsListEl.appendChild(item);
  });
}

document.getElementById("folderTabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".ftab"); if (!btn) return;
  activeFolderTab = btn.dataset.tab;
  document.querySelectorAll(".ftab").forEach(t => t.classList.toggle("active", t === btn));
  renderDocsList();
});
document.getElementById("btnDocsMenu").addEventListener("click", () => { saveDoc(); renderDocsList(); docsModal.classList.add("open"); });
document.getElementById("btnCloseDocs").addEventListener("click", () => docsModal.classList.remove("open"));
docSearchInput.addEventListener("input", renderDocsList);
document.getElementById("btnNewDoc").addEventListener("click", () => {
  const nd = makeNewDocObject(); docsStore.unshift(nd); openDocById(nd.id); docsModal.classList.remove("open");
});

document.getElementById("importDocInput").addEventListener("change", async (e) => {
  const file = e.target.files[0]; if (!file) return;
  const baseName = file.name.replace(/\.[^.]+$/, "");
  try {
    let html = "";
    if (file.name.toLowerCase().endsWith(".docx")) {
      const arrayBuffer = await file.arrayBuffer();
      html = (await window.mammoth.convertToHtml({ arrayBuffer })).value || "<p><br></p>";
    } else if (file.name.toLowerCase().endsWith(".html") || file.name.toLowerCase().endsWith(".htm")) {
      html = await file.text();
    } else {
      html = (await file.text()).split(/\r?\n/).map(l => `<p>${l ? l.replace(/</g, "&lt;") : "<br>"}</p>`).join("");
    }
    const nd = makeNewDocObject(baseName, html);
    docsStore.unshift(nd); openDocById(nd.id); docsModal.classList.remove("open");
  } catch (err) { alert("ফাইল খোলা যায়নি: " + err.message); }
  e.target.value = "";
});

// ৩. কার্সার ও ইনসার্ট
function captureCursor() {
  const sel = window.getSelection();
  if (sel.rangeCount > 0 && pageFrame.contains(sel.anchorNode)) savedRange = sel.getRangeAt(0).cloneRange();
}

function insertHtmlAtCursor(html) {
  (lastActiveEditor || page).focus();
  const sel = window.getSelection();
  if (savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }
  document.execCommand("insertHTML", false, html);
  captureCursor(); updateStats(); saveDoc();
}

// ৪. জুম ও ২-আঙুলের Pinch-to-Zoom
function syncZoomBoxSize() {
  const w = pageScaler.offsetWidth, h = pageScaler.offsetHeight;
  if (w > 0 && h > 0) {
    pageZoomBox.style.width = `${Math.round(w * currentZoom)}px`;
    pageZoomBox.style.height = `${Math.round(h * currentZoom)}px`;
  }
}
function applyZoom(zoom) {
  currentZoom = Math.max(0.3, Math.min(2.5, zoom));
  pageScaler.style.transform = `scale(${currentZoom})`;
  syncZoomBoxSize();
  document.getElementById("zoomLabel").textContent = `${Math.round(currentZoom * 100)}%`;
}
function fitToScreen() {
  const availableW = workspace.clientWidth - 20, rawW = pageScaler.offsetWidth;
  if (rawW > 0 && availableW < rawW) applyZoom(availableW / rawW);
  else applyZoom(1);
}
if (typeof ResizeObserver !== "undefined") new ResizeObserver(syncZoomBoxSize).observe(pageScaler);
document.getElementById("btnZoomIn").onclick = () => applyZoom(currentZoom + 0.15);
document.getElementById("btnZoomOut").onclick = () => applyZoom(currentZoom - 0.15);
document.getElementById("btnZoomFit").onclick = fitToScreen;

let isPinching = false, pinchStartDist = 0, pinchStartZoom = 1;
function getTouchDist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
workspace.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2 && !activeDragSide) {
    if (e.cancelable) e.preventDefault();
    isPinching = true; pinchStartDist = getTouchDist(e.touches); pinchStartZoom = currentZoom;
  }
}, { passive: false });
workspace.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && !activeDragSide) {
    if (e.cancelable) e.preventDefault();
    if (!isPinching || pinchStartDist <= 0) { isPinching = true; pinchStartDist = getTouchDist(e.touches); pinchStartZoom = currentZoom; return; }
    applyZoom(pinchStartZoom * (getTouchDist(e.touches) / pinchStartDist));
  }
}, { passive: false });
workspace.addEventListener("touchend", (e) => { if (e.touches.length < 2) { isPinching = false; pinchStartDist = 0; } });
workspace.addEventListener("touchcancel", () => { isPinching = false; pinchStartDist = 0; });

// ৫. MS Word রুলার স্কেল + ৪ দিকের মার্জিন টেনে ছোট-বড় করা
function getPaperDimMm() {
  let w = 210, h = 297;
  if (currentPageSize === "legal") { w = 215.9; h = 355.6; }
  else if (currentPageSize === "letter") { w = 215.9; h = 279.4; }
  else if (currentPageSize === "foolscap") { w = 215.9; h = 330.2; }
  else if (currentPageSize === "custom") { w = customPageW; h = customPageH; }
  return currentOrientation === "landscape" ? { w: h, h: w } : { w, h };
}

function renderRulers() {
  const dim = getPaperDimMm();
  const isInch = rulerUnit === "in";
  rulerCorner.textContent = isInch ? "in" : "cm";

  const stepMm = isInch ? 25.4 : 10;
  const minorMm = isInch ? 6.35 : 5;

  topRulerTicks.style.backgroundImage = `
    repeating-linear-gradient(to right, #475569 0, #475569 1px, transparent 1px, transparent ${stepMm}mm),
    repeating-linear-gradient(to right, #94a3b8 0, #94a3b8 1px, transparent 1px, transparent ${minorMm}mm)
  `;
  leftRulerTicks.style.backgroundImage = `
    repeating-linear-gradient(to bottom, #475569 0, #475569 1px, transparent 1px, transparent ${stepMm}mm),
    repeating-linear-gradient(to bottom, #94a3b8 0, #94a3b8 1px, transparent 1px, transparent ${minorMm}mm)
  `;

  topRulerTicks.innerHTML = "";
  const countH = Math.floor(dim.w / stepMm);
  for (let i = 1; i <= countH; i++) {
    const sp = document.createElement("span");
    sp.className = "r-num-h";
    sp.style.left = `${i * stepMm}mm`;
    sp.textContent = i;
    topRulerTicks.appendChild(sp);
  }

  leftRulerTicks.innerHTML = "";
  const countV = Math.floor(dim.h / stepMm);
  for (let i = 1; i <= countV; i++) {
    const sp = document.createElement("span");
    sp.className = "r-num-v";
    sp.style.top = `${i * stepMm}mm`;
    sp.textContent = i;
    leftRulerTicks.appendChild(sp);
  }
}

rulerCorner.addEventListener("click", () => {
  rulerUnit = rulerUnit === "cm" ? "in" : "cm";
  localStorage.setItem("easyword_ruler_unit", rulerUnit);
  renderRulers();
});

let activeDragSide = null; // 'left' | 'right' | 'top' | 'bottom'
let dragStartPos = 0;
let dragStartMm = 0;
let activeHandleEl = null;

function startMarginDrag(side, clientX, clientY, el) {
  activeDragSide = side;
  activeHandleEl = el;
  if (el) el.classList.add("dragging");
  dragStartPos = (side === "left" || side === "right") ? clientX : clientY;
  dragStartMm = currentMargins[side];
  showMarginToast(side, dragStartMm);
}

function showMarginToast(side, mmVal) {
  const names = { left: "বাম মার্জিন", right: "ডান মার্জিন", top: "উপরের মার্জিন", bottom: "নিচের মার্জিন" };
  const inchVal = (mmVal / 25.4).toFixed(2);
  marginDragToast.textContent = `${names[side]}: ${mmVal.toFixed(1)} mm (${inchVal}")`;
  marginDragToast.classList.add("show");
}

function moveMarginDrag(clientX, clientY) {
  if (!activeDragSide) return;
  const pxPerMm = 3.779527559 * currentZoom;
  const curPos = (activeDragSide === "left" || activeDragSide === "right") ? clientX : clientY;
  let deltaMm = (curPos - dragStartPos) / pxPerMm;
  if (activeDragSide === "right" || activeDragSide === "bottom") deltaMm = -deltaMm;

  const maxMm = (activeDragSide === "top" || activeDragSide === "bottom") ? 110 : 95;
  const nextMm = Math.round(Math.max(5, Math.min(maxMm, dragStartMm + deltaMm)) * 2) / 2;
  currentMargins[activeDragSide] = nextMm;

  const effLeft = currentMargins.left + currentGutter;
  rulerGrid.style.setProperty("--m-top", `${currentMargins.top}mm`);
  rulerGrid.style.setProperty("--m-right", `${currentMargins.right}mm`);
  rulerGrid.style.setProperty("--m-bottom", `${currentMargins.bottom}mm`);
  rulerGrid.style.setProperty("--m-left", `${effLeft}mm`);

  showMarginToast(activeDragSide, nextMm);
  updatePageInfoBar();
}

function endMarginDrag() {
  if (!activeDragSide) return;
  if (activeHandleEl) activeHandleEl.classList.remove("dragging");
  activeDragSide = null;
  activeHandleEl = null;
  marginDragToast.classList.remove("show");
  applyPageSetup();
}

document.querySelectorAll("[data-drag]").forEach(el => {
  const side = el.dataset.drag;
  el.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); startMarginDrag(side, e.clientX, e.clientY, el); });
  el.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) {
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      startMarginDrag(side, e.touches[0].clientX, e.touches[0].clientY, el);
    }
  }, { passive: false });
});

window.addEventListener("mousemove", (e) => moveMarginDrag(e.clientX, e.clientY));
window.addEventListener("mouseup", endMarginDrag);
window.addEventListener("touchmove", (e) => {
  if (activeDragSide && e.touches.length >= 1) {
    if (e.cancelable) e.preventDefault();
    moveMarginDrag(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: false });
window.addEventListener("touchend", endMarginDrag);
window.addEventListener("touchcancel", endMarginDrag);

// ৬. পেজ সেটআপ ও স্ট্যাম্প মোড
function updatePageInfoBar() {
  const sz = currentPageSize === "custom" ? `${customPageW}×${customPageH}` : currentPageSize.toUpperCase();
  document.getElementById("pageInfo").textContent =
    `${sz} (${currentOrientation === "portrait" ? "L" : "W"}) | T:${currentMargins.top} B:${currentMargins.bottom} L:${currentMargins.left} R:${currentMargins.right}mm` +
    (stampEnabled ? ` | স্ট্যাম্প:${stampHeightMm}mm` : "");
}

function applyPageSetup() {
  let cls = `page size-${currentPageSize} ${currentOrientation}`;
  if (showGuides) cls += " show-guides";
  if (stampEnabled) cls += " stamp-active";
  pageFrame.className = cls;
  rulerGrid.classList.toggle("show-guides", showGuides);

  if (currentPageSize === "custom") {
    const dim = getPaperDimMm();
    pageFrame.style.width = `${dim.w}mm`;
    pageFrame.style.minHeight = `${dim.h}mm`;
  } else {
    pageFrame.style.width = "";
    pageFrame.style.minHeight = "";
  }

  const effLeft = currentMargins.left + currentGutter;
  rulerGrid.style.setProperty("--m-top", `${currentMargins.top}mm`);
  rulerGrid.style.setProperty("--m-right", `${currentMargins.right}mm`);
  rulerGrid.style.setProperty("--m-bottom", `${currentMargins.bottom}mm`);
  rulerGrid.style.setProperty("--m-left", `${effLeft}mm`);
  rulerGrid.style.setProperty("--stamp-h", stampEnabled ? `${stampHeightMm}mm` : "0mm");
  pageFrame.style.border = currentBorder === "none" ? "none" : currentBorder;

  renderRulers();

  stampSpaceLabel.textContent = `${stampHeightMm} mm`;
  btnStampMenu.classList.toggle("active", stampEnabled);
  btnToggleGuides.classList.toggle("active", showGuides);
  footerPageNumSpan.textContent = showPageNum ? "Page 1" : "";
  updateFooterEmptyState();

  const dim = getPaperDimMm();
  const sizeCss = `${dim.w}mm ${dim.h}mm`;
  document.getElementById("dynamicPrintStyle").textContent = `
    @media print { @page { size: ${sizeCss}; margin: ${currentMargins.top}mm 0 ${currentMargins.bottom}mm 0; } }
  `;

  updatePageInfoBar();
  fitToScreen();
  saveDoc();
}

btnToggleGuides.addEventListener("click", () => { showGuides = !showGuides; applyPageSetup(); });

// স্ট্যাম্প
document.getElementById("btnStampMinus").addEventListener("click", () => { stampHeightMm = Math.max(20, stampHeightMm - 5); applyPageSetup(); });
document.getElementById("btnStampPlus").addEventListener("click", () => { stampHeightMm = Math.min(170, stampHeightMm + 5); applyPageSetup(); });
document.getElementById("btnStampOff").addEventListener("click", () => { stampEnabled = false; applyPageSetup(); });

const stampModal = document.getElementById("stampModal");
const chkStampMode = document.getElementById("chkStampMode");
const stampPresetSelect = document.getElementById("stampPresetSelect");
const stampHeightRange = document.getElementById("stampHeightRange");
const stampHeightInput = document.getElementById("stampHeightInput");
const stampRangeLabel = document.getElementById("stampRangeLabel");
const chkStampLegal = document.getElementById("chkStampLegal");

btnStampMenu.addEventListener("click", () => {
  chkStampMode.checked = true;
  stampHeightRange.value = Math.min(150, Math.max(40, stampHeightMm));
  stampHeightInput.value = stampHeightMm;
  stampRangeLabel.textContent = `${stampHeightMm} mm`;
  chkStampLegal.checked = currentPageSize === "legal" || !stampEnabled;
  stampModal.classList.add("open");
});
stampPresetSelect.addEventListener("change", () => {
  if (stampPresetSelect.value !== "custom") {
    const v = parseInt(stampPresetSelect.value, 10);
    stampHeightRange.value = v; stampHeightInput.value = v; stampRangeLabel.textContent = `${v} mm`;
  }
});
stampHeightRange.addEventListener("input", () => {
  stampHeightInput.value = stampHeightRange.value; stampRangeLabel.textContent = `${stampHeightRange.value} mm`; stampPresetSelect.value = "custom";
});
stampHeightInput.addEventListener("input", () => {
  const v = parseInt(stampHeightInput.value, 10) || 95;
  stampHeightRange.value = Math.min(150, Math.max(40, v)); stampRangeLabel.textContent = `${v} mm`; stampPresetSelect.value = "custom";
});
const closeStampModal = () => stampModal.classList.remove("open");
document.getElementById("btnCloseStamp").addEventListener("click", closeStampModal);
document.getElementById("btnCancelStamp").addEventListener("click", closeStampModal);
document.getElementById("btnApplyStamp").addEventListener("click", () => {
  stampEnabled = chkStampMode.checked;
  stampHeightMm = Math.max(20, Math.min(170, parseInt(stampHeightInput.value, 10) || 95));
  if (stampEnabled && chkStampLegal.checked) {
    currentPageSize = "legal"; currentOrientation = "portrait";
    if (currentMargins.top > 15) currentMargins.top = 10;
  }
  applyPageSetup(); closeStampModal();
});

// MS Word পেজ ও মার্জিন সেটআপ মোডাল (Inch / cm / mm + Gutter)
const setupModal = document.getElementById("pageSetupModal");
const marginUnitSelect = document.getElementById("marginUnitSelect");
const mSize = document.getElementById("modalPageSize");
const customPaperRow = document.getElementById("customPaperRow");
const customPageWInp = document.getElementById("customPageW");
const customPageHInp = document.getElementById("customPageH");
const mOrient = document.getElementById("modalOrientation");
const mPreset = document.getElementById("modalMarginPreset");
const mTop = document.getElementById("marginTop");
const mBottom = document.getElementById("marginBottom");
const mLeft = document.getElementById("marginLeft");
const mRight = document.getElementById("marginRight");
const mGutter = document.getElementById("marginGutter");
const mGuides = document.getElementById("modalShowGuides");
const mShowNum = document.getElementById("modalShowPageNum");
const mColor = document.getElementById("modalPageColor");
const mBorder = document.getElementById("modalPageBorder");

let modalUnit = "mm";
function fromMm(mm, unit) {
  if (unit === "in") return +(mm / 25.4).toFixed(2);
  if (unit === "cm") return +(mm / 10).toFixed(2);
  return +mm.toFixed(1);
}
function toMm(val, unit) {
  const n = parseFloat(val) || 0;
  if (unit === "in") return n * 25.4;
  if (unit === "cm") return n * 10;
  return n;
}

function fillMarginInputsFromMm(t, b, l, r, g) {
  mTop.value = fromMm(t, modalUnit);
  mBottom.value = fromMm(b, modalUnit);
  mLeft.value = fromMm(l, modalUnit);
  mRight.value = fromMm(r, modalUnit);
  mGutter.value = fromMm(g, modalUnit);
}

marginUnitSelect.addEventListener("change", () => {
  const t = toMm(mTop.value, modalUnit), b = toMm(mBottom.value, modalUnit);
  const l = toMm(mLeft.value, modalUnit), r = toMm(mRight.value, modalUnit), g = toMm(mGutter.value, modalUnit);
  modalUnit = marginUnitSelect.value;
  fillMarginInputsFromMm(t, b, l, r, g);
});

mSize.addEventListener("change", () => {
  customPaperRow.style.display = mSize.value === "custom" ? "grid" : "none";
});

document.getElementById("btnPageSetup").addEventListener("click", () => {
  modalUnit = marginUnitSelect.value;
  mSize.value = currentPageSize;
  customPaperRow.style.display = currentPageSize === "custom" ? "grid" : "none";
  customPageWInp.value = customPageW;
  customPageHInp.value = customPageH;
  mOrient.value = currentOrientation;
  fillMarginInputsFromMm(currentMargins.top, currentMargins.bottom, currentMargins.left, currentMargins.right, currentGutter);
  mPreset.value = "custom";
  mGuides.checked = showGuides; mShowNum.checked = showPageNum;
  mColor.value = document.getElementById("pageColor").value;
  mBorder.value = currentBorder;
  setupModal.classList.add("open");
});

mPreset.addEventListener("change", () => {
  const p = mPreset.value;
  if (p === "normal") fillMarginInputsFromMm(25.4, 25.4, 25.4, 25.4, 0);
  else if (p === "narrow") fillMarginInputsFromMm(12.7, 12.7, 12.7, 12.7, 0);
  else if (p === "moderate") fillMarginInputsFromMm(25.4, 25.4, 19.05, 19.05, 0);
  else if (p === "wide") fillMarginInputsFromMm(25.4, 25.4, 50.8, 50.8, 0);
  else if (p === "legal") fillMarginInputsFromMm(25.4, 25.4, 38.1, 19.05, 0);
});

[mTop, mBottom, mLeft, mRight, mGutter].forEach(inp => inp.addEventListener("input", () => { mPreset.value = "custom"; }));
document.querySelectorAll(".swatch").forEach(btn => btn.addEventListener("click", () => { mColor.value = btn.dataset.color; }));

const closeSetupModal = () => setupModal.classList.remove("open");
document.getElementById("btnCloseModal").addEventListener("click", closeSetupModal);
document.getElementById("btnCancelSetup").addEventListener("click", closeSetupModal);

document.getElementById("btnApplySetup").addEventListener("click", () => {
  currentPageSize = mSize.value;
  customPageW = Math.max(80, Math.min(500, parseFloat(customPageWInp.value) || 210));
  customPageH = Math.max(80, Math.min(600, parseFloat(customPageHInp.value) || 297));
  currentOrientation = mOrient.value;
  currentMargins = {
    top: Math.max(0, toMm(mTop.value, modalUnit)),
    bottom: Math.max(0, toMm(mBottom.value, modalUnit)),
    left: Math.max(0, toMm(mLeft.value, modalUnit)),
    right: Math.max(0, toMm(mRight.value, modalUnit))
  };
  currentGutter = Math.max(0, toMm(mGutter.value, modalUnit));
  showGuides = mGuides.checked; showPageNum = mShowNum.checked; currentBorder = mBorder.value;
  pageFrame.style.backgroundColor = mColor.value;
  document.getElementById("pageColor").value = mColor.value;
  applyPageSetup(); closeSetupModal();
});

// ৭. ↕️ লাইন ও প্যারাগ্রাফ স্পেসিং মোডাল
const spacingModal = document.getElementById("spacingModal");
const spLineHeight = document.getElementById("spLineHeight");
const spBefore = document.getElementById("spBefore");
const spAfter = document.getElementById("spAfter");
const spIndent = document.getElementById("spIndent");

function applyParagraphSpacing() {
  pageFrame.style.lineHeight = currentLineSpacing;
  page.style.lineHeight = currentLineSpacing;
  pageFrame.style.setProperty("--p-before", `${currentParaBefore}pt`);
  pageFrame.style.setProperty("--p-after", `${currentParaAfter}pt`);
  pageFrame.style.setProperty("--p-indent", `${currentFirstIndent}mm`);
}

document.getElementById("btnSpacingModal").addEventListener("click", () => {
  spLineHeight.value = currentLineSpacing;
  spBefore.value = currentParaBefore;
  spAfter.value = currentParaAfter;
  spIndent.value = String(currentFirstIndent);
  spacingModal.classList.add("open");
});
const closeSpacing = () => spacingModal.classList.remove("open");
document.getElementById("btnCloseSpacing").addEventListener("click", closeSpacing);
document.getElementById("btnCancelSpacing").addEventListener("click", closeSpacing);

document.getElementById("btnApplySpacing").addEventListener("click", () => {
  currentLineSpacing = spLineHeight.value;
  currentParaBefore = Math.max(0, parseFloat(spBefore.value) || 0);
  currentParaAfter = Math.max(0, parseFloat(spAfter.value) || 0);
  currentFirstIndent = parseFloat(spIndent.value) || 0;
  page.querySelectorAll("p, h1, h2, h3, li").forEach(el => { el.style.lineHeight = currentLineSpacing; });
  applyParagraphSpacing();
  saveDoc();
  closeSpacing();
});

// ৮. 🔢 ক্রমিক নং (১. ২. ৩., ক. খ., 1. 2.) ও বুলেট লাইব্রেরি
const listModal = document.getElementById("listModal");
document.getElementById("btnListMenu").addEventListener("click", () => { captureCursor(); listModal.classList.add("open"); });
document.getElementById("btnCloseListModal").addEventListener("click", () => listModal.classList.remove("open"));

function applyListStyle(kind, styleName) {
  listModal.classList.remove("open");
  (lastActiveEditor || page).focus();
  const sel = window.getSelection();
  if (savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }

  if (kind === "none") {
    const node = sel.anchorNode;
    const el = node ? (node.nodeType === 1 ? node : node.parentElement) : null;
    if (el && el.closest("ol")) document.execCommand("insertOrderedList", false, null);
    else if (el && el.closest("ul")) document.execCommand("insertUnorderedList", false, null);
    saveDoc();
    return;
  }

  const node0 = sel.anchorNode;
  const el0 = node0 ? (node0.nodeType === 1 ? node0 : node0.parentElement) : null;
  const existingList = el0 ? el0.closest("ol, ul") : null;

  if (kind === "ol") {
    if (!existingList || existingList.tagName !== "OL") {
      document.execCommand("insertOrderedList", false, null);
    }
  } else {
    if (!existingList || existingList.tagName !== "UL") {
      document.execCommand("insertUnorderedList", false, null);
    }
  }

  const selAfter = window.getSelection();
  if (selAfter.rangeCount > 0) {
    const n = selAfter.anchorNode;
    const el = n ? (n.nodeType === 1 ? n : n.parentElement) : null;
    const targetList = el ? el.closest(kind) : null;
    if (targetList) {
      targetList.classList.remove("doc-checklist");
      targetList.style.listStyleType = styleName;
      targetList.dataset.listType = styleName;
    }
  }
  saveDoc();
}

document.getElementById("numStyleGrid").addEventListener("click", (e) => {
  const btn = e.target.closest(".list-opt");
  if (btn) applyListStyle(btn.dataset.kind, btn.dataset.style);
});
document.getElementById("bulletStyleGrid").addEventListener("click", (e) => {
  const btn = e.target.closest(".list-opt");
  if (btn) applyListStyle(btn.dataset.kind, btn.dataset.style);
});

// Change Case (Aa) ইংরেজি লেখার জন্য
document.getElementById("btnChangeCase").addEventListener("click", () => {
  const sel = window.getSelection();
  if (!sel.rangeCount || sel.isCollapsed) { alert("আগে কিছু লেখা সিলেক্ট (Select) করুন!"); return; }
  const txt = sel.toString();
  let next = txt;
  if (txt === txt.toUpperCase()) next = txt.toLowerCase();
  else if (txt === txt.toLowerCase()) next = txt.replace(/\b\w/g, c => c.toUpperCase());
  else next = txt.toUpperCase();
  document.execCommand("insertText", false, next);
  saveDoc();
});

// ৯. সহজ টেবিল
const tableModal = document.getElementById("tableModal");
const visualGrid = document.getElementById("visualTableGrid");
const gridDimLabel = document.getElementById("gridDimLabel");

for (let r = 1; r <= 6; r++) {
  for (let c = 1; c <= 6; c++) {
    const cell = document.createElement("div");
    cell.className = "vt-cell"; cell.dataset.r = r; cell.dataset.c = c;
    cell.addEventListener("mouseenter", () => highlightGrid(r, c));
    cell.addEventListener("click", () => { insertTable(r, c); tableModal.classList.remove("open"); });
    visualGrid.appendChild(cell);
  }
}
function highlightGrid(rows, cols) {
  gridDimLabel.textContent = `${rows} × ${cols}`;
  visualGrid.querySelectorAll(".vt-cell").forEach(el => {
    const r = parseInt(el.dataset.r, 10), c = parseInt(el.dataset.c, 10);
    el.classList.toggle("active", r <= rows && c <= cols);
  });
}
function insertTable(rows, cols) {
  let html = "<table><tbody>";
  for (let r = 0; r < rows; r++) {
    html += "<tr>"; for (let c = 0; c < cols; c++) html += "<td>&nbsp;</td>"; html += "</tr>";
  }
  html += "</tbody></table><p><br></p>";
  insertHtmlAtCursor(html);
}

document.getElementById("btnQuickTable").addEventListener("click", () => { captureCursor(); highlightGrid(0, 0); tableModal.classList.add("open"); });
document.getElementById("btnCloseTableModal").addEventListener("click", () => tableModal.classList.remove("open"));
document.getElementById("btnDoInsertTable").addEventListener("click", () => {
  const r = parseInt(document.getElementById("tblRows").value, 10) || 3;
  const c = parseInt(document.getElementById("tblCols").value, 10) || 3;
  tableModal.classList.remove("open"); insertTable(r, c);
});

// ১০. ইন্টারঅ্যাক্টিভ দাগ
function clearLineSelection() {
  if (selectedLine) selectedLine.classList.remove("selected-line");
  selectedLine = null;
  lineToolbar.classList.remove("show");
}
function selectLineElement(lineWrap) {
  clearLineSelection();
  selectedLine = lineWrap;
  selectedLine.classList.add("selected-line");
  lineColorPicker.value = selectedLine.dataset.c || "#000000";
  lineToolbar.classList.add("show");
}
function deleteLineElement(lineWrap) {
  if (!lineWrap) return;
  const row = lineWrap.closest(".doc-line-row") || lineWrap;
  row.remove();
  clearLineSelection();
  saveDoc();
}

function createAndInsertLine(width = "90px", thickness = "2", style = "solid", color = "#000000") {
  const row = document.createElement("div");
  row.className = "doc-line-row";
  row.setAttribute("contenteditable", "false");

  const wrap = document.createElement("div");
  wrap.className = "doc-line-wrap";
  wrap.dataset.w = width; wrap.dataset.t = thickness; wrap.dataset.s = style; wrap.dataset.c = color;
  wrap.style.width = width;

  const bar = document.createElement("div");
  bar.className = "doc-line-bar";
  bar.style.borderBottom = `${thickness}px ${style} ${color}`;

  const delBtn = document.createElement("button");
  delBtn.type = "button"; delBtn.className = "line-inline-del"; delBtn.textContent = "×"; delBtn.title = "দাগ মুছুন";

  wrap.appendChild(bar); wrap.appendChild(delBtn); row.appendChild(wrap);
  const nextP = document.createElement("p"); nextP.innerHTML = "<br>";

  page.focus();
  const sel = window.getSelection();
  let insertedAfter = null;
  if (savedRange && page.contains(savedRange.commonAncestorContainer)) {
    const node = savedRange.startContainer;
    const el = node.nodeType === 1 ? node : node.parentElement;
    insertedAfter = el ? el.closest("p, h1, h2, h3, ul, ol, table, .doc-line-row, .callout-box") : null;
  } else if (sel.rangeCount > 0 && page.contains(sel.anchorNode)) {
    const node = sel.anchorNode;
    const el = node.nodeType === 1 ? node : node.parentElement;
    insertedAfter = el ? el.closest("p, h1, h2, h3, ul, ol, table, .doc-line-row, .callout-box") : null;
  }

  if (insertedAfter && insertedAfter !== page && page.contains(insertedAfter)) {
    insertedAfter.after(row); row.after(nextP);
  } else {
    page.appendChild(row); page.appendChild(nextP);
  }

  const r = document.createRange();
  r.setStart(nextP, 0); r.collapse(true);
  sel.removeAllRanges(); sel.addRange(r);
  savedRange = r.cloneRange();

  selectLineElement(wrap);
  saveDoc();
}

document.getElementById("btnShortLine").addEventListener("click", () => {
  captureCursor(); createAndInsertLine("90px", "2", "solid", "#000000");
});

function updateSelectedLineStyle(newW, newT, newS, newC) {
  if (!selectedLine) return;
  const bar = selectedLine.querySelector(".doc-line-bar");
  const w = newW !== undefined ? newW : (selectedLine.dataset.w || "90px");
  const t = newT !== undefined ? newT : (selectedLine.dataset.t || "2");
  const s = newS !== undefined ? newS : (selectedLine.dataset.s || "solid");
  const c = newC !== undefined ? newC : (selectedLine.dataset.c || "#000000");

  selectedLine.dataset.w = w; selectedLine.dataset.t = t; selectedLine.dataset.s = s; selectedLine.dataset.c = c;
  selectedLine.style.width = w;
  if (bar) {
    bar.style.borderBottom = `${t}px ${s} ${c}`;
    bar.style.height = `${Math.max(2, Math.ceil(parseFloat(t) || 2))}px`;
  }
  saveDoc();
}

document.getElementById("btnLineSmaller").addEventListener("click", () => {
  if (!selectedLine) return;
  const curW = selectedLine.dataset.w || "90px";
  if (curW.endsWith("%")) updateSelectedLineStyle(`${Math.max(15, parseInt(curW, 10) - 10)}%`);
  else updateSelectedLineStyle(`${Math.max(30, (parseInt(curW, 10) || 90) - 20)}px`);
});
document.getElementById("btnLineBigger").addEventListener("click", () => {
  if (!selectedLine) return;
  const curW = selectedLine.dataset.w || "90px";
  if (curW.endsWith("%")) updateSelectedLineStyle(`${Math.min(100, parseInt(curW, 10) + 10)}%`);
  else { const px = parseInt(curW, 10) || 90; updateSelectedLineStyle(px >= 320 ? "100%" : `${px + 20}px`); }
});
lineToolbar.querySelectorAll("button[data-line-w]").forEach(btn => btn.addEventListener("click", () => updateSelectedLineStyle(btn.dataset.lineW)));
lineToolbar.querySelectorAll("button[data-line-t]").forEach(btn => btn.addEventListener("click", () => updateSelectedLineStyle(undefined, btn.dataset.lineT, btn.dataset.lineS)));
lineColorPicker.addEventListener("input", (e) => updateSelectedLineStyle(undefined, undefined, undefined, e.target.value));
lineToolbar.querySelectorAll("button[data-line-align]").forEach(btn => {
  btn.addEventListener("click", () => {
    if (!selectedLine) return;
    const row = selectedLine.closest(".doc-line-row");
    if (row) row.style.textAlign = btn.dataset.lineAlign;
    saveDoc();
  });
});
document.getElementById("btnLineDelete").addEventListener("click", () => deleteLineElement(selectedLine));

page.addEventListener("click", (e) => {
  const inlineDel = e.target.closest(".line-inline-del");
  if (inlineDel) { e.stopPropagation(); deleteLineElement(inlineDel.closest(".doc-line-wrap")); return; }

  const lineWrap = e.target.closest(".doc-line-wrap");
  if (lineWrap && page.contains(lineWrap)) selectLineElement(lineWrap);
  else clearLineSelection();

  if (e.target.tagName === "IMG") { selectedImg = e.target; imgToolbar.classList.add("show"); }
  else { selectedImg = null; imgToolbar.classList.remove("show"); }

  const cell = e.target.closest("td, th");
  if (cell && page.contains(cell)) { selectedCell = cell; tableToolbar.classList.add("show"); }
  else { selectedCell = null; tableToolbar.classList.remove("show"); }
});

document.getElementById("btnTblAddRow").addEventListener("click", () => {
  if (!selectedCell) return;
  const row = selectedCell.closest("tr"), newRow = row.cloneNode(true);
  newRow.querySelectorAll("td, th").forEach(td => td.innerHTML = "&nbsp;");
  row.after(newRow); saveDoc();
});
document.getElementById("btnTblAddCol").addEventListener("click", () => {
  if (!selectedCell) return;
  const table = selectedCell.closest("table"), colIdx = selectedCell.cellIndex;
  table.querySelectorAll("tr").forEach(tr => { tr.insertCell(colIdx + 1).innerHTML = "&nbsp;"; });
  saveDoc();
});
document.getElementById("btnTblDelRow").addEventListener("click", () => {
  if (!selectedCell) return;
  const row = selectedCell.closest("tr"), table = row.closest("table");
  if (table.rows.length <= 1) table.remove(); else row.remove();
  tableToolbar.classList.remove("show"); saveDoc();
});
document.getElementById("btnTblDelCol").addEventListener("click", () => {
  if (!selectedCell) return;
  const table = selectedCell.closest("table"), colIdx = selectedCell.cellIndex;
  if (table.rows[0].cells.length <= 1) table.remove();
  else table.querySelectorAll("tr").forEach(tr => tr.deleteCell(colIdx));
  tableToolbar.classList.remove("show"); saveDoc();
});
document.getElementById("btnTblDel").addEventListener("click", () => {
  if (!selectedCell) return;
  selectedCell.closest("table").remove(); selectedCell = null; tableToolbar.classList.remove("show"); saveDoc();
});

imgToolbar.querySelectorAll("button[data-img-size]").forEach(btn => {
  btn.addEventListener("click", () => { if (!selectedImg) return; selectedImg.style.width = btn.dataset.imgSize; saveDoc(); });
});
imgToolbar.querySelectorAll("button[data-img-align]").forEach(btn => {
  btn.addEventListener("click", () => {
    if (!selectedImg) return;
    const align = btn.dataset.imgAlign;
    selectedImg.style.display = "block";
    selectedImg.style.marginLeft = align === "left" ? "0" : "auto";
    selectedImg.style.marginRight = align === "right" ? "0" : "auto";
    saveDoc();
  });
});
document.getElementById("btnImgDelete").addEventListener("click", () => {
  if (!selectedImg) return; selectedImg.remove(); selectedImg = null; imgToolbar.classList.remove("show"); saveDoc();
});

// ১১. Find & Replace
const findModal = document.getElementById("findModal");
const findInput = document.getElementById("findInput");
const replaceInput = document.getElementById("replaceInput");
const findMatchCase = document.getElementById("findMatchCase");
const findCountText = document.getElementById("findCountText");

function countMatches() {
  const q = findInput.value;
  if (!q) { findCountText.textContent = ""; return; }
  const text = page.innerText || "";
  const flags = findMatchCase.checked ? "g" : "gi";
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = text.match(new RegExp(escaped, flags));
  findCountText.textContent = `${matches ? matches.length : 0} টি পাওয়া গেছে`;
}

function replaceInPage(replaceAll = false) {
  const q = findInput.value, r = replaceInput.value; if (!q) return;
  const flags = (findMatchCase.checked ? "" : "i") + (replaceAll ? "g" : "");
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, flags);
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let replaced = 0;
  for (const node of nodes) {
    if (regex.test(node.textContent)) {
      node.textContent = node.textContent.replace(regex, r);
      replaced++;
      if (!replaceAll) break;
    }
  }
  if (replaced > 0) { saveDoc(); updateStats(); }
  countMatches();
}

document.getElementById("btnFindReplace").addEventListener("click", () => { findModal.classList.add("open"); findInput.focus(); countMatches(); });
document.getElementById("btnCloseFind").addEventListener("click", () => findModal.classList.remove("open"));
findInput.addEventListener("input", countMatches);
findMatchCase.addEventListener("change", countMatches);
document.getElementById("btnReplaceOne").addEventListener("click", () => replaceInPage(false));
document.getElementById("btnReplaceAll").addEventListener("click", () => replaceInPage(true));

// ১২. ইনসার্ট মেনু ও আর্ট বোর্ড
const insertModal = document.getElementById("insertModal");
const closeInsertModal = () => insertModal.classList.remove("open");
document.getElementById("btnInsertMenu").addEventListener("click", () => { captureCursor(); insertModal.classList.add("open"); });
document.getElementById("btnCloseInsert").addEventListener("click", closeInsertModal);

document.getElementById("btnInsShortLine").addEventListener("click", () => { closeInsertModal(); createAndInsertLine("90px", "2", "solid", "#000000"); });
document.getElementById("btnInsMedLine").addEventListener("click", () => { closeInsertModal(); createAndInsertLine("50%", "2", "solid", "#000000"); });
document.getElementById("btnInsHr").addEventListener("click", () => { closeInsertModal(); createAndInsertLine("100%", "2", "solid", "#000000"); });
document.getElementById("btnInsDoubleLine").addEventListener("click", () => { closeInsertModal(); createAndInsertLine("100%", "4", "double", "#000000"); });

const sigCanvas = document.getElementById("sigCanvas");
const sigCtx = sigCanvas.getContext("2d");
const artToolMode = document.getElementById("artToolMode");
const artBrushSize = document.getElementById("artBrushSize");
const artColor = document.getElementById("artColor");

let isDrawing = false, hasDrawn = false, startX = 0, startY = 0, snapshot = null;
function getSigPos(e) {
  const rect = sigCanvas.getBoundingClientRect();
  const cx = e.touches ? e.touches[0].clientX : e.clientX;
  const cy = e.touches ? e.touches[0].clientY : e.clientY;
  return { x: (cx - rect.left) * (sigCanvas.width / rect.width), y: (cy - rect.top) * (sigCanvas.height / rect.height) };
}
function drawArrow(ctx, x1, y1, x2, y2) {
  const head = 12, angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.stroke();
}
function startArt(e) {
  e.preventDefault(); isDrawing = true; hasDrawn = true;
  const p = getSigPos(e); startX = p.x; startY = p.y;
  sigCtx.lineWidth = parseInt(artBrushSize.value, 10) || 4;
  sigCtx.lineCap = "round"; sigCtx.lineJoin = "round"; sigCtx.strokeStyle = artColor.value;
  if (artToolMode.value === "pen") { sigCtx.beginPath(); sigCtx.moveTo(p.x, p.y); }
  else snapshot = sigCtx.getImageData(0, 0, sigCanvas.width, sigCanvas.height);
}
function moveArt(e) {
  if (!isDrawing) return; e.preventDefault();
  const p = getSigPos(e), mode = artToolMode.value;
  if (mode === "pen") { sigCtx.lineTo(p.x, p.y); sigCtx.stroke(); }
  else {
    sigCtx.putImageData(snapshot, 0, 0);
    if (mode === "line") { sigCtx.beginPath(); sigCtx.moveTo(startX, startY); sigCtx.lineTo(p.x, p.y); sigCtx.stroke(); }
    else if (mode === "rect") sigCtx.strokeRect(startX, startY, p.x - startX, p.y - startY);
    else if (mode === "circle") { const r = Math.hypot(p.x - startX, p.y - startY); sigCtx.beginPath(); sigCtx.arc(startX, startY, r, 0, Math.PI * 2); sigCtx.stroke(); }
    else if (mode === "arrow") drawArrow(sigCtx, startX, startY, p.x, p.y);
  }
}
function endArt() { isDrawing = false; }
sigCanvas.addEventListener("mousedown", startArt);
sigCanvas.addEventListener("mousemove", moveArt);
window.addEventListener("mouseup", endArt);
sigCanvas.addEventListener("touchstart", startArt, { passive: false });
sigCanvas.addEventListener("touchmove", moveArt, { passive: false });
sigCanvas.addEventListener("touchend", endArt);

document.getElementById("btnSigClear").addEventListener("click", () => { sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height); hasDrawn = false; });
document.getElementById("btnSigInsert").addEventListener("click", () => {
  if (!hasDrawn) { alert("আগে বোর্ডের ভেতরে কিছু আঁকুন!"); return; }
  const dataUrl = sigCanvas.toDataURL("image/png");
  closeInsertModal();
  insertHtmlAtCursor(`<p><img src="${dataUrl}" style="width:200px; display:inline-block;" /></p>`);
  sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height); hasDrawn = false;
});

document.getElementById("insertImgInput").addEventListener("change", (e) => {
  const file = e.target.files[0]; if (!file) return;
  const widthVal = document.getElementById("insertImgWidth").value;
  const reader = new FileReader();
  reader.onload = (ev) => { closeInsertModal(); insertHtmlAtCursor(`<p><img src="${ev.target.result}" style="width:${widthVal}; display:inline-block;" /></p>`); };
  reader.readAsDataURL(file); e.target.value = "";
});

document.getElementById("btnInsPageBreak").addEventListener("click", () => { closeInsertModal(); insertHtmlAtCursor(`<div class="page-break" contenteditable="false">--- পেজ ব্রেক ---</div><p><br></p>`); });
document.getElementById("btnInsBox").addEventListener("click", () => { closeInsertModal(); insertHtmlAtCursor(`<div class="callout-box"><p>এখানে গুরুত্বপূর্ণ তথ্য লিখুন...</p></div><p><br></p>`); });
document.getElementById("btnInsBnDate").addEventListener("click", () => { closeInsertModal(); insertHtmlAtCursor(new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" }) + " "); });
document.getElementById("btnInsEnDate").addEventListener("click", () => { closeInsertModal(); insertHtmlAtCursor(new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }) + " "); });
document.getElementById("btnInsLink").addEventListener("click", () => {
  const text = prompt("লিংকের লেখা:", "ওয়েবসাইট লিংক"); if (!text) return;
  const url = prompt("URL লিখুন:", "https://"); if (!url) return;
  closeInsertModal(); insertHtmlAtCursor(`<a href="${url}" target="_blank">${text}</a> `);
});
document.getElementById("symbolGrid").addEventListener("click", (e) => {
  if (e.target.tagName !== "BUTTON") return;
  closeInsertModal(); insertHtmlAtCursor(e.target.textContent);
});

// ১৩. ফরম্যাটিং, চেকলিস্ট, ভয়েস
document.getElementById("headingStyle").addEventListener("change", (e) => {
  const val = e.target.value;
  (lastActiveEditor || page).focus();
  if (val === "title") {
    document.execCommand("formatBlock", false, "h1");
    const sel = window.getSelection();
    if (sel.anchorNode) { const h = (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement).closest("h1"); if (h) h.className = "doc-title-block"; }
  } else if (val === "subtitle") {
    document.execCommand("formatBlock", false, "p");
    const sel = window.getSelection();
    if (sel.anchorNode) { const p = (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement).closest("p"); if (p) p.className = "doc-subtitle-block"; }
  } else document.execCommand("formatBlock", false, val);
  saveDoc();
});

document.getElementById("btnChecklist").addEventListener("click", () => {
  captureCursor();
  insertHtmlAtCursor(`<ul class="doc-checklist"><li><input type="checkbox" /> <span>কাজ ১</span></li></ul><p><br></p>`);
});

page.addEventListener("change", (e) => {
  if (e.target && e.target.type === "checkbox") {
    if (e.target.checked) e.target.setAttribute("checked", "checked");
    else e.target.removeAttribute("checked");
    const li = e.target.closest("li");
    if (li) li.classList.toggle("checked-item", e.target.checked);
    saveDoc();
  }
});

const btnVoice = document.getElementById("btnVoice");
window.onNativeVoiceResult = function (spokenText) { if (spokenText) insertHtmlAtCursor(spokenText + " "); };
btnVoice.addEventListener("click", () => {
  captureCursor();
  const lang = avroEnabled ? "bn-BD" : "en-US";
  if (window.AndroidOffice && typeof window.AndroidOffice.startVoiceTyping === "function") {
    window.AndroidOffice.startVoiceTyping(lang); return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) { alert("এই ব্রাউজারে Voice Typing সাপোর্ট নেই।"); return; }
  const rec = new SpeechRec();
  rec.lang = lang; rec.interimResults = false;
  btnVoice.classList.add("listening"); btnVoice.textContent = "🎤 বলুন...";
  rec.onresult = (ev) => insertHtmlAtCursor(ev.results[0][0].transcript + " ");
  rec.onerror = () => { btnVoice.classList.remove("listening"); btnVoice.textContent = "🎤 ভয়েস"; };
  rec.onend = () => { btnVoice.classList.remove("listening"); btnVoice.textContent = "🎤 ভয়েস"; };
  rec.start();
});

document.querySelectorAll(".tool-btn[data-cmd]").forEach(btn => {
  btn.addEventListener("click", () => { (lastActiveEditor || page).focus(); document.execCommand(btn.dataset.cmd, false, null); saveDoc(); });
});
document.getElementById("fontFamily").addEventListener("change", (e) => { (lastActiveEditor || page).focus(); document.execCommand("fontName", false, e.target.value); saveDoc(); });
document.getElementById("fontSize").addEventListener("change", (e) => {
  const pt = e.target.value, target = lastActiveEditor || page;
  target.focus(); document.execCommand("fontSize", false, "7");
  target.querySelectorAll('font[size="7"]').forEach(el => { el.removeAttribute("size"); el.style.fontSize = `${pt}pt`; });
  saveDoc();
});
document.getElementById("textColor").addEventListener("input", (e) => { (lastActiveEditor || page).focus(); document.execCommand("foreColor", false, e.target.value); saveDoc(); });
document.getElementById("highlightColor").addEventListener("input", (e) => { (lastActiveEditor || page).focus(); document.execCommand("hiliteColor", false, e.target.value); saveDoc(); });
document.getElementById("pageColor").addEventListener("input", (e) => { pageFrame.style.backgroundColor = e.target.value; saveDoc(); });

// ১৪. অভ্র বাংলা টাইপিং + Backspace দাগ ডিলিট + Tab লিস্ট ইন্ডেন্ট
function toggleAvro() {
  avroEnabled = !avroEnabled;
  btnAvroToggle.classList.toggle("active", avroEnabled);
  avroStateText.textContent = avroEnabled ? "বাংলা" : "English";
  if (!avroEnabled) avroPreview.style.display = "none";
}
btnAvroToggle.addEventListener("click", () => { toggleAvro(); (lastActiveEditor || page).focus(); });

function getTrailingLatinWord() {
  const sel = window.getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0), node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) return null;
  const beforeCursor = node.textContent.slice(0, range.startOffset);
  const match = beforeCursor.match(/([a-zA-Z0-9^`:.]+)$/);
  if (!match) return null;
  return { node, offset: range.startOffset, word: match[1] };
}

function convertCurrentWordWithDelimiter(delimiter = "") {
  const sel = window.getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0), node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) return false;
  const beforeCursor = node.textContent.slice(0, range.startOffset);
  const escapedDelim = delimiter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`([a-zA-Z0-9^:\`]+)${escapedDelim}$`);
  const match = beforeCursor.match(regex);
  if (!match) return false;

  const rawWord = match[1];
  const banglaWord = window.AvroPhonetic.parse(rawWord);
  const startPos = range.startOffset - rawWord.length - delimiter.length;
  const afterText = node.textContent.slice(range.startOffset);
  const prefixText = node.textContent.slice(0, startPos);

  const finalDelim = delimiter === "." ? "।" : delimiter;
  node.textContent = prefixText + banglaWord + finalDelim + afterText;

  const newOffset = prefixText.length + banglaWord.length + finalDelim.length;
  const newRange = document.createRange();
  newRange.setStart(node, newOffset);
  newRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(newRange);
  avroPreview.style.display = "none";
  return true;
}

function attachAvroHandlers(editorEl) {
  editorEl.addEventListener("focus", () => { lastActiveEditor = editorEl; });

  editorEl.addEventListener("input", (e) => {
    if (autoHideTools && !toolsCollapsed) { toolsCollapsed = true; syncRibbonCollapseUI(); }
    updateStats();
    saveDoc();
    if (!avroEnabled) return;
    const data = e.data || "";
    const triggers = [" ", "\u00A0", ",", "!", "?", ";", ":", "-", ")", "("];
    if (triggers.includes(data)) { convertCurrentWordWithDelimiter(data); return; }
    if (data === ".") {
      const sel = window.getSelection();
      if (sel.rangeCount) {
        const node = sel.getRangeAt(0).startContainer;
        if (node.nodeType === Node.TEXT_NODE) {
          const before = node.textContent.slice(0, sel.getRangeAt(0).startOffset);
          if (!before.endsWith(".`")) {
            if (!convertCurrentWordWithDelimiter(".")) {
              const pos = sel.getRangeAt(0).startOffset;
              node.textContent = node.textContent.slice(0, pos - 1) + "।" + node.textContent.slice(pos);
              const r = document.createRange();
              r.setStart(node, pos); r.collapse(true);
              sel.removeAllRanges(); sel.addRange(r);
            }
          }
        }
      }
      return;
    }
    const info = getTrailingLatinWord();
    if (info && /[a-zA-Z]/.test(info.word)) {
      avroPreview.textContent = `${info.word} → ${window.AvroPhonetic.parse(info.word)}`;
      avroPreview.style.display = "inline-block";
    } else { avroPreview.style.display = "none"; }
  });

  editorEl.addEventListener("keydown", (e) => {
    if (e.key === "Backspace" || e.key === "Delete") {
      if (selectedLine && editorEl === page) { e.preventDefault(); deleteLineElement(selectedLine); return; }
      if (e.key === "Backspace" && editorEl === page) {
        const sel = window.getSelection();
        if (sel.rangeCount && sel.isCollapsed) {
          const range = sel.getRangeAt(0), container = range.startContainer;
          const block = container.nodeType === 1 ? container : container.parentElement;
          const curP = block ? block.closest("p") : null;
          if (curP && range.startOffset === 0 && !curP.textContent.replace(/\u00A0/g, "").trim()) {
            const prev = curP.previousElementSibling;
            if (prev && prev.classList && prev.classList.contains("doc-line-row")) {
              e.preventDefault(); prev.remove(); clearLineSelection(); saveDoc(); return;
            }
          }
        }
      }
    }

    if (e.key === "Tab" && editorEl === page) {
      const sel = window.getSelection();
      if (sel.rangeCount) {
        const el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        if (el && el.closest("li")) {
          e.preventDefault();
          document.execCommand(e.shiftKey ? "outdent" : "indent", false, null);
          saveDoc();
          return;
        }
      }
    }

    if (avroEnabled && (e.key === "Enter" || e.key === "Tab")) {
      const info = getTrailingLatinWord();
      if (info && /[a-zA-Z]/.test(info.word)) {
        convertCurrentWordWithDelimiter("");
        if (e.key === "Tab") e.preventDefault();
      }
    }
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === "m") { e.preventDefault(); toggleAvro(); }
      else if (key === "s") { e.preventDefault(); saveDoc(); }
      else if (key === "p") { e.preventDefault(); triggerPrint(); }
      else if (key === "f") { e.preventDefault(); findModal.classList.add("open"); findInput.focus(); }
    }
  });
}

window.addEventListener("keydown", (e) => {
  if ((e.key === "Backspace" || e.key === "Delete") && selectedLine && document.activeElement === document.body) {
    e.preventDefault(); deleteLineElement(selectedLine);
  }
});

[page, leftMarginNote, pageHeaderEl, footerTextSpan].forEach(attachAvroHandlers);
avroPreview.addEventListener("click", () => { (lastActiveEditor || page).focus(); convertCurrentWordWithDelimiter(""); });

function updateStats() {
  const text = (page.innerText || "").trim();
  const words = text ? text.split(/\s+/).length : 0;
  const dim = getPaperDimMm();
  const onePagePx = dim.h * 3.779527559;
  const estPages = Math.max(1, Math.ceil((pageFrame.scrollHeight - 10) / onePagePx));
  document.getElementById("wordCount").textContent = `শব্দ: ${words} | পেজ: ~${estPages}`;
}

// ১৫. PDF, Word (.docx) ও প্রিন্ট (বাংলা ক্রমিক নং সহ)
function toBnDigits(num) {
  const d = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(num).split("").map(ch => d[ch] || ch).join("");
}

function getListMarkerText(listType, index1) {
  if (listType === "bengali") return toBnDigits(index1) + ". ";
  if (listType === "bengali-paren") return toBnDigits(index1) + ") ";
  if (listType === "bengali-alpha") {
    const letters = "কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ";
    return (letters[(index1 - 1) % letters.length] || "ক") + ". ";
  }
  if (listType === "arrow-bullet") return "➢ ";
  if (listType === "check-bullet") return "✓ ";
  return "";
}

async function saveBlobFile(blob, fileName, mimeType, subFolder) {
  if (window.AndroidOffice && typeof window.AndroidOffice.saveToDownloads === "function") {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result || "").split(",")[1] || "");
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const status = window.AndroidOffice.saveToDownloads(base64, fileName, mimeType, subFolder);
    if (status !== "OK") alert("ফাইল সেভ করতে সমস্যা হয়েছে: " + status);
    return;
  }
  addBrowserExportLog(subFolder, fileName, blob.size || 0);
  saveAs(blob, fileName);
}

function triggerPrint() {
  clearLineSelection();
  if (window.AndroidOffice && typeof window.AndroidOffice.printDocument === "function") {
    window.AndroidOffice.printDocument(docTitle.value.trim() || "EASY_WORD_EDITOR");
  } else { window.print(); }
}

async function exportPdfDoc() {
  clearLineSelection();
  const fileName = (docTitle.value.trim() || "document") + ".pdf";
  const bgColor = (document.getElementById("pageColor").value || "#ffffff").toLowerCase();
  const isWhitePage = bgColor === "#ffffff";

  const prevTransform = pageScaler.style.transform;
  const prevBoxW = pageZoomBox.style.width;
  const prevBoxH = pageZoomBox.style.height;
  pageScaler.style.transform = "none";
  pageZoomBox.style.width = "";
  pageZoomBox.style.height = "";
  pageFrame.classList.add("exporting-pdf");
  if (showPageNum) footerPageNumSpan.textContent = "";

  if (isWhitePage) {
    rulerGrid.style.setProperty("--m-top", "0mm");
    rulerGrid.style.setProperty("--m-bottom", "0mm");
  }

  const dim = getPaperDimMm();
  const format = [dim.w, dim.h];
  const opt = {
    margin: isWhitePage ? [currentMargins.top, 0, currentMargins.bottom, 0] : 0,
    filename: fileName,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    pagebreak: { mode: ["css", "legacy"], avoid: ["p", "tr", "img"], after: ".page-break" },
    jsPDF: { unit: "mm", format: format, orientation: currentOrientation }
  };

  try {
    const pdf = await html2pdf().set(opt).from(pageFrame).toPdf().get("pdf");
    if (showPageNum) {
      const total = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= total; i++) {
        pdf.setPage(i); pdf.setFontSize(9); pdf.setTextColor(100);
        const pw = pdf.internal.pageSize.getWidth();
        const ph = pdf.internal.pageSize.getHeight();
        pdf.text(`Page ${i} of ${total}`, pw - 15, ph - 8, { align: "right" });
      }
    }
    await saveBlobFile(pdf.output("blob"), fileName, "application/pdf", "PDF");
  } finally {
    pageFrame.classList.remove("exporting-pdf");
    rulerGrid.style.setProperty("--m-top", `${currentMargins.top}mm`);
    rulerGrid.style.setProperty("--m-bottom", `${currentMargins.bottom}mm`);
    if (showPageNum) footerPageNumSpan.textContent = "Page 1";
    pageScaler.style.transform = prevTransform;
    pageZoomBox.style.width = prevBoxW;
    pageZoomBox.style.height = prevBoxH;
  }
}

async function exportWordDoc() {
  clearLineSelection();
  const fileName = (docTitle.value.trim() || "document") + ".docx";
  const bgColor = document.getElementById("pageColor").value || "#ffffff";
  const dim = getPaperDimMm();
  const pageSizeCss = `${dim.w}mm ${dim.h}mm`;
  const effLeft = currentMargins.left + currentGutter;

  const headerTxt = pageHeaderEl.innerHTML.trim();
  const footerTxt = footerTextSpan.innerHTML.trim();
  const leftNoteTxt = leftMarginNote.innerText.trim() ? leftMarginNote.innerHTML : "";

  const stampWordSpace = stampEnabled ? `<div style="height:${stampHeightMm}mm;">&nbsp;</div>` : "";
  const headerHtml = headerTxt ? `<p style="font-size:9.5pt;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;">${headerTxt}</p>` : "";
  const footerHtml = footerTxt ? `<p style="font-size:9.5pt;color:#555;border-top:1px solid #ddd;padding-top:4px;">${footerTxt}</p>` : "";

  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = page.innerHTML;

  // দাগ রূপান্তর
  tempDiv.querySelectorAll(".doc-line-row").forEach(row => {
    const wrap = row.querySelector(".doc-line-wrap");
    const w = wrap ? (wrap.dataset.w || "90px") : "90px";
    const c = wrap ? (wrap.dataset.c || "#000000") : "#000000";
    const t = wrap ? (wrap.dataset.t || "2") : "2";
    const s = wrap ? (wrap.dataset.s || "solid") : "solid";
    const align = row.style.textAlign || "left";
    if (w === "100%") row.outerHTML = `<hr style="border:none;border-top:${t}px ${s} ${c};" />`;
    else {
      const count = w.endsWith("%") ? Math.round(parseInt(w, 10) * 0.7) : Math.max(8, Math.round((parseInt(w, 10) || 90) / 5));
      row.outerHTML = `<p style="text-align:${align};"><span style="color:${c};text-decoration:underline;">${"&nbsp;".repeat(count)}</span></p>`;
    }
  });

  // বাংলা ক্রমিক নং ও কাস্টম বুলেট যেন MS Word-এও হুবহু দেখায়
  tempDiv.querySelectorAll("ol, ul").forEach(list => {
    const lt = list.dataset.listType || list.style.listStyleType || "";
    if (["bengali", "bengali-paren", "bengali-alpha", "arrow-bullet", "check-bullet"].includes(lt)) {
      let out = "";
      Array.from(list.children).forEach((li, i) => {
        if (li.tagName === "LI") {
          out += `<p style="margin-left:18pt;"><b>${getListMarkerText(lt, i + 1)}</b>${li.innerHTML}</p>`;
        }
      });
      list.outerHTML = out;
    }
  });

  const cleanBodyHtml = tempDiv.innerHTML;
  const bodyContent = leftNoteTxt
    ? `<table style="width:100%;border:none;border-collapse:collapse;">
         <tr>
           <td style="width:24%;vertical-align:top;border:none;font-size:9.5pt;padding-right:10px;">${leftNoteTxt}</td>
           <td style="width:76%;vertical-align:top;border:none;">${cleanBodyHtml}</td>
         </tr>
       </table>`
    : cleanBodyHtml;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <style>
          @page { size: ${pageSizeCss}; margin: ${currentMargins.top}mm ${currentMargins.right}mm ${currentMargins.bottom}mm ${effLeft}mm; }
          body { background-color: ${bgColor}; font-family: 'Noto Sans Bengali', 'Times New Roman', serif; font-size: 12pt; line-height: ${currentLineSpacing}; }
          p { margin-top: ${currentParaBefore}pt; margin-bottom: ${currentParaAfter}pt; text-indent: ${currentFirstIndent}mm; padding: 0; }
          table { border-collapse: collapse; width: 100%; }
          td, th { border: 1px solid #555; padding: 5px; }
        </style>
      </head>
      <body bgcolor="${bgColor}">${stampWordSpace}${headerHtml}${bodyContent}${footerHtml}</body>
    </html>
  `;

  const converted = window.htmlDocx.asBlob(htmlContent, {
    orientation: currentOrientation,
    margins: {
      top: Math.round(currentMargins.top * 56.7),
      right: Math.round(currentMargins.right * 56.7),
      bottom: Math.round(currentMargins.bottom * 56.7),
      left: leftNoteTxt ? 720 : Math.round(effLeft * 56.7)
    }
  });

  await saveBlobFile(converted, fileName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Word");
}

document.getElementById("btnPdf").addEventListener("click", exportPdfDoc);
document.getElementById("btnPrint").addEventListener("click", triggerPrint);
document.getElementById("btnDocx").addEventListener("click", exportWordDoc);
docTitle.addEventListener("input", saveDoc);

initDocsStore();
window.addEventListener("load", fitToScreen);
window.addEventListener("resize", () => {
  if (window.innerWidth !== lastWinWidth) {
    lastWinWidth = window.innerWidth;
    fitToScreen();
  }
});
