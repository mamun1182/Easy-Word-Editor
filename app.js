const ribbonEl = document.getElementById("ribbon");
const btnToggleTools = document.getElementById("btnToggleTools");
const btnAutoHide = document.getElementById("btnAutoHide");

const pageFrame = document.getElementById("pageFrame");
const page = document.getElementById("page");
const leftMarginNote = document.getElementById("leftMarginNote");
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
const imgToolbar = document.getElementById("imgToolbar");
const tableToolbar = document.getElementById("tableToolbar");
const btnToggleGuides = document.getElementById("btnToggleGuides");

let avroEnabled = true;
let currentZoom = 1;
let lastWinWidth = window.innerWidth;
let savedRange = null;
let selectedImg = null;
let selectedCell = null;
let lastActiveEditor = page;

let toolsCollapsed = localStorage.getItem("easyword_tools_collapsed") === "1";
let autoHideTools = localStorage.getItem("easyword_autohide") === "1";

let docsStore = [];
let activeDocId = null;
let currentPageSize = "a4";
let currentOrientation = "portrait";
let currentMargins = { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 };
let currentBorder = "none";
let showPageNum = false;
let showGuides = true;

workspace.style.touchAction = "pan-x pan-y";
document.execCommand("defaultParagraphSeparator", false, "p");

// ০. টুলবার ম্যানুয়াল হাইড ও অটো-হাইড
function syncRibbonCollapseUI() {
  ribbonEl.classList.toggle("tools-collapsed", toolsCollapsed);
  btnToggleTools.textContent = toolsCollapsed ? "🔽 টুলস" : "🔼 টুলস";
  btnAutoHide.classList.toggle("active", autoHideTools);
  localStorage.setItem("easyword_tools_collapsed", toolsCollapsed ? "1" : "0");
  localStorage.setItem("easyword_autohide", autoHideTools ? "1" : "0");
}

btnToggleTools.addEventListener("click", () => {
  toolsCollapsed = !toolsCollapsed;
  syncRibbonCollapseUI();
});

btnAutoHide.addEventListener("click", () => {
  autoHideTools = !autoHideTools;
  if (autoHideTools) toolsCollapsed = true;
  syncRibbonCollapseUI();
});

syncRibbonCollapseUI();

// ১. থিম সিস্টেম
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

// ২. ফাইল ম্যানেজার
function makeNewDocObject(title = "নতুন ডকুমেন্ট", html = "<p>এখানে লেখা শুরু করুন...</p>") {
  return {
    id: "doc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    title, html, leftMarginHtml: "", headerHtml: "", footerHtml: "",
    updatedAt: Date.now(),
    pageSize: "a4", orientation: "portrait",
    margins: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
    pageColor: "#ffffff", pageBorder: "none",
    showPageNum: false, showGuides: true
  };
}

function initDocsStore() {
  try {
    const raw = localStorage.getItem("easyword_docs_v1");
    if (raw) docsStore = JSON.parse(raw);
  } catch (e) { docsStore = []; }

  if (!Array.isArray(docsStore) || docsStore.length === 0) {
    docsStore = [makeNewDocObject()];
  }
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
  pageHeaderEl.innerHTML = doc.headerHtml || (doc.headerText || "");
  footerTextSpan.innerHTML = doc.footerHtml || (doc.footerText || "");

  currentPageSize = doc.pageSize || "a4";
  currentOrientation = doc.orientation || "portrait";
  currentMargins = doc.margins || { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 };
  currentBorder = doc.pageBorder || "none";
  showPageNum = !!doc.showPageNum;
  showGuides = doc.showGuides !== undefined ? doc.showGuides : true;

  const pColor = doc.pageColor || "#ffffff";
  pageFrame.style.backgroundColor = pColor;
  document.getElementById("pageColor").value = pColor;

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
    pageSize: currentPageSize,
    orientation: currentOrientation,
    margins: currentMargins,
    pageColor: document.getElementById("pageColor").value,
    pageBorder: currentBorder,
    showPageNum,
    showGuides
  };

  try {
    localStorage.setItem("easyword_docs_v1", JSON.stringify(docsStore));
    saveStatus.textContent = "সেভড";
    setTimeout(() => { saveStatus.textContent = "অটো"; }, 900);
  } catch (e) {
    saveStatus.textContent = "মেমোরি পূর্ণ";
  }
}

const docsModal = document.getElementById("docsModal");
const docsListEl = document.getElementById("docsList");
const docSearchInput = document.getElementById("docSearchInput");

function renderDocsList() {
  const q = (docSearchInput.value || "").trim().toLowerCase();
  const sorted = [...docsStore].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const filtered = q ? sorted.filter(d => (d.title || "").toLowerCase().includes(q)) : sorted;

  docsListEl.innerHTML = "";
  if (filtered.length === 0) {
    docsListEl.innerHTML = `<p style="text-align:center;opacity:0.7;">কোনো ডকুমেন্ট পাওয়া যায়নি।</p>`;
    return;
  }

  filtered.forEach(d => {
    const item = document.createElement("div");
    item.className = "doc-item" + (d.id === activeDocId ? " active-doc" : "");
    const dt = new Date(d.updatedAt || Date.now()).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    item.innerHTML = `
      <div class="doc-item-info">
        <span class="doc-item-title">${d.title || "শিরোনামহীন"}</span>
        <span class="doc-item-date">আপডেট: ${dt}</span>
      </div>
      <div class="doc-item-actions">
        <button type="button" data-act="open">খুলুন</button>
        <button type="button" data-act="dup">কপি</button>
        <button type="button" data-act="del">মুছুন</button>
      </div>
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
      if (activeDocId === d.id) openDocById(docsStore[0].id);
      else saveDoc();
      renderDocsList();
    };
    docsListEl.appendChild(item);
  });
}

document.getElementById("btnDocsMenu").addEventListener("click", () => { saveDoc(); renderDocsList(); docsModal.classList.add("open"); });
document.getElementById("btnCloseDocs").addEventListener("click", () => docsModal.classList.remove("open"));
docSearchInput.addEventListener("input", renderDocsList);
document.getElementById("btnNewDoc").addEventListener("click", () => {
  const nd = makeNewDocObject(); docsStore.unshift(nd); openDocById(nd.id); docsModal.classList.remove("open");
});

document.getElementById("importDocInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const baseName = file.name.replace(/\.[^.]+$/, "");
  try {
    let html = "";
    if (file.name.toLowerCase().endsWith(".docx")) {
      const arrayBuffer = await file.arrayBuffer();
      const result = await window.mammoth.convertToHtml({ arrayBuffer });
      html = result.value || "<p><br></p>";
    } else if (file.name.toLowerCase().endsWith(".html") || file.name.toLowerCase().endsWith(".htm")) {
      html = await file.text();
    } else {
      const txt = await file.text();
      html = txt.split(/\r?\n/).map(line => `<p>${line ? line.replace(/</g, "&lt;") : "<br>"}</p>`).join("");
    }
    const nd = makeNewDocObject(baseName, html);
    docsStore.unshift(nd); openDocById(nd.id); docsModal.classList.remove("open");
  } catch (err) { alert("ফাইল খোলা যায়নি: " + err.message); }
  e.target.value = "";
});

// ৩. কার্সার ও ইনসার্ট
function captureCursor() {
  const sel = window.getSelection();
  if (sel.rangeCount > 0 && pageFrame.contains(sel.anchorNode)) {
    savedRange = sel.getRangeAt(0).cloneRange();
  }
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
  const w = pageFrame.offsetWidth;
  const h = pageFrame.offsetHeight;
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
  const availableW = workspace.clientWidth - 24;
  const pageW = pageFrame.offsetWidth;
  if (pageW > 0 && availableW < pageW) applyZoom(availableW / pageW);
  else applyZoom(1);
}

if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(syncZoomBoxSize).observe(pageFrame);
}

document.getElementById("btnZoomIn").onclick = () => applyZoom(currentZoom + 0.15);
document.getElementById("btnZoomOut").onclick = () => applyZoom(currentZoom - 0.15);
document.getElementById("btnZoomFit").onclick = fitToScreen;

let isPinching = false, pinchStartDist = 0, pinchStartZoom = 1;
function getTouchDist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }

workspace.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    if (e.cancelable) e.preventDefault();
    isPinching = true;
    pinchStartDist = getTouchDist(e.touches);
    pinchStartZoom = currentZoom;
  }
}, { passive: false });

workspace.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2) {
    if (e.cancelable) e.preventDefault();
    if (!isPinching || pinchStartDist <= 0) {
      isPinching = true; pinchStartDist = getTouchDist(e.touches); pinchStartZoom = currentZoom; return;
    }
    applyZoom(pinchStartZoom * (getTouchDist(e.touches) / pinchStartDist));
  }
}, { passive: false });

workspace.addEventListener("touchend", (e) => { if (e.touches.length < 2) { isPinching = false; pinchStartDist = 0; } });
workspace.addEventListener("touchcancel", () => { isPinching = false; pinchStartDist = 0; });

// ৫. পেজ সেটআপ ও মার্জিন গাইড
function applyPageSetup() {
  pageFrame.className = `page size-${currentPageSize} ${currentOrientation}` + (showGuides ? " show-guides" : "");
  pageFrame.style.setProperty("--m-top", `${currentMargins.top}mm`);
  pageFrame.style.setProperty("--m-right", `${currentMargins.right}mm`);
  pageFrame.style.setProperty("--m-bottom", `${currentMargins.bottom}mm`);
  pageFrame.style.setProperty("--m-left", `${currentMargins.left}mm`);
  pageFrame.style.border = currentBorder === "none" ? "none" : currentBorder;

  btnToggleGuides.classList.toggle("active", showGuides);
  footerPageNumSpan.textContent = showPageNum ? "Page 1" : "";
  updateFooterEmptyState();

  const sizeMap = { a4: "A4", legal: "215.9mm 355.6mm", letter: "215.9mm 279.4mm" };
  document.getElementById("dynamicPrintStyle").textContent = `
    @media print { @page { size: ${sizeMap[currentPageSize]} ${currentOrientation}; margin: 0; } }
  `;

  document.getElementById("pageInfo").textContent = `${currentPageSize.toUpperCase()} (${currentOrientation === "portrait" ? "L" : "W"}) | বাম: ${currentMargins.left}mm`;
  fitToScreen();
  saveDoc();
}

btnToggleGuides.addEventListener("click", () => { showGuides = !showGuides; applyPageSetup(); });

const setupModal = document.getElementById("pageSetupModal");
const mSize = document.getElementById("modalPageSize");
const mOrient = document.getElementById("modalOrientation");
const mPreset = document.getElementById("modalMarginPreset");
const mTop = document.getElementById("marginTop");
const mBottom = document.getElementById("marginBottom");
const mLeft = document.getElementById("marginLeft");
const mRight = document.getElementById("marginRight");
const mGuides = document.getElementById("modalShowGuides");
const mShowNum = document.getElementById("modalShowPageNum");
const mColor = document.getElementById("modalPageColor");
const mBorder = document.getElementById("modalPageBorder");

document.getElementById("btnPageSetup").addEventListener("click", () => {
  mSize.value = currentPageSize; mOrient.value = currentOrientation;
  mTop.value = currentMargins.top; mBottom.value = currentMargins.bottom;
  mLeft.value = currentMargins.left; mRight.value = currentMargins.right;
  mGuides.checked = showGuides; mShowNum.checked = showPageNum;
  mColor.value = document.getElementById("pageColor").value;
  mBorder.value = currentBorder;
  setupModal.classList.add("open");
});

mPreset.addEventListener("change", () => {
  if (mPreset.value === "normal") { mTop.value = 25.4; mBottom.value = 25.4; mLeft.value = 25.4; mRight.value = 25.4; }
  else if (mPreset.value === "legal") { mTop.value = 25.4; mBottom.value = 25.4; mLeft.value = 38; mRight.value = 19; }
  else if (mPreset.value === "narrow") { mTop.value = 12.7; mBottom.value = 12.7; mLeft.value = 12.7; mRight.value = 12.7; }
  else if (mPreset.value === "moderate") { mTop.value = 19; mBottom.value = 19; mLeft.value = 19; mRight.value = 19; }
});
[mTop, mBottom, mLeft, mRight].forEach(inp => inp.addEventListener("input", () => { mPreset.value = "custom"; }));
document.querySelectorAll(".swatch").forEach(btn => btn.addEventListener("click", () => { mColor.value = btn.dataset.color; }));

const closeSetupModal = () => setupModal.classList.remove("open");
document.getElementById("btnCloseModal").addEventListener("click", closeSetupModal);
document.getElementById("btnCancelSetup").addEventListener("click", closeSetupModal);

document.getElementById("btnApplySetup").addEventListener("click", () => {
  currentPageSize = mSize.value; currentOrientation = mOrient.value;
  currentMargins = {
    top: parseFloat(mTop.value) || 0, bottom: parseFloat(mBottom.value) || 0,
    left: parseFloat(mLeft.value) || 0, right: parseFloat(mRight.value) || 0
  };
  showGuides = mGuides.checked;
  showPageNum = mShowNum.checked;
  currentBorder = mBorder.value;
  pageFrame.style.backgroundColor = mColor.value;
  document.getElementById("pageColor").value = mColor.value;
  applyPageSetup(); closeSetupModal();
});

// ৬. সহজ টেবিল
const tableModal = document.getElementById("tableModal");
const visualGrid = document.getElementById("visualTableGrid");
const gridDimLabel = document.getElementById("gridDimLabel");

for (let r = 1; r <= 6; r++) {
  for (let c = 1; c <= 6; c++) {
    const cell = document.createElement("div");
    cell.className = "vt-cell";
    cell.dataset.r = r; cell.dataset.c = c;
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
    html += "<tr>";
    for (let c = 0; c < cols; c++) html += "<td>&nbsp;</td>";
    html += "</tr>";
  }
  html += "</tbody></table><p><br></p>";
  insertHtmlAtCursor(html);
}

document.getElementById("btnQuickTable").addEventListener("click", () => { captureCursor(); highlightGrid(0, 0); tableModal.classList.add("open"); });
document.getElementById("btnCloseTableModal").addEventListener("click", () => tableModal.classList.remove("open"));
document.getElementById("btnDoInsertTable").addEventListener("click", () => {
  const r = parseInt(document.getElementById("tblRows").value, 10) || 3;
  const c = parseInt(document.getElementById("tblCols").value, 10) || 3;
  tableModal.classList.remove("open");
  insertTable(r, c);
});

page.addEventListener("click", (e) => {
  if (e.target.tagName === "IMG") { selectedImg = e.target; imgToolbar.classList.add("show"); }
  else { selectedImg = null; imgToolbar.classList.remove("show"); }

  const cell = e.target.closest("td, th");
  if (cell && page.contains(cell)) { selectedCell = cell; tableToolbar.classList.add("show"); }
  else { selectedCell = null; tableToolbar.classList.remove("show"); }
});

document.getElementById("btnTblAddRow").addEventListener("click", () => {
  if (!selectedCell) return;
  const row = selectedCell.closest("tr");
  const newRow = row.cloneNode(true);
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

// ৭. Find & Replace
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
  const q = findInput.value, r = replaceInput.value;
  if (!q) return;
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

// ৮. 🎨 আর্ট বোর্ড ও ইনসার্ট মেনু
const insertModal = document.getElementById("insertModal");
const closeInsertModal = () => insertModal.classList.remove("open");
document.getElementById("btnInsertMenu").addEventListener("click", () => { captureCursor(); insertModal.classList.add("open"); });
document.getElementById("btnCloseInsert").addEventListener("click", closeInsertModal);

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
document.getElementById("btnInsHr").addEventListener("click", () => { closeInsertModal(); insertHtmlAtCursor(`<hr class="doc-hr" /><p><br></p>`); });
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

// ৯. ফরম্যাটিং, স্টাইল, চেকলিস্ট, ভয়েস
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

document.getElementById("lineSpacing").addEventListener("change", (e) => {
  const val = e.target.value;
  (lastActiveEditor || page).focus();
  const sel = window.getSelection();
  if (sel.rangeCount && sel.anchorNode) {
    const el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    const block = el.closest("p, h1, h2, h3, li, div.callout-box");
    if (block && block !== page) block.style.lineHeight = val;
    else page.style.lineHeight = val;
  } else page.style.lineHeight = val;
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

// ১০. অভ্র বাংলা টাইপিং + অটো-হাইড ট্রিগার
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
    // অটো-হাইড চালু থাকলে টাইপ করার সাথে সাথেই নিচের ২টি সারি লুকিয়ে যাবে
    if (autoHideTools && !toolsCollapsed) {
      toolsCollapsed = true;
      syncRibbonCollapseUI();
    }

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

[page, leftMarginNote, pageHeaderEl, footerTextSpan].forEach(attachAvroHandlers);
avroPreview.addEventListener("click", () => { (lastActiveEditor || page).focus(); convertCurrentWordWithDelimiter(""); });

function updateStats() {
  const text = (page.innerText || "").trim();
  const words = text ? text.split(/\s+/).length : 0;
  document.getElementById("wordCount").textContent = `শব্দ: ${words} | অক্ষর: ${text.length}`;
}

// ১১. PDF, Word (.docx) ও প্রিন্ট
async function saveBlobFile(blob, fileName, mimeType) {
  if (window.AndroidOffice && typeof window.AndroidOffice.saveToDownloads === "function") {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result || "").split(",")[1] || "");
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const status = window.AndroidOffice.saveToDownloads(base64, fileName, mimeType);
    if (status !== "OK") alert("ফাইল সেভ করতে সমস্যা হয়েছে: " + status);
    return;
  }
  saveAs(blob, fileName);
}

function triggerPrint() {
  if (window.AndroidOffice && typeof window.AndroidOffice.printDocument === "function") {
    window.AndroidOffice.printDocument(docTitle.value.trim() || "EASY_WORD_EDITOR");
  } else { window.print(); }
}

document.getElementById("btnPdf").addEventListener("click", async () => {
  const fileName = (docTitle.value.trim() || "document") + ".pdf";
  const prevTransform = pageScaler.style.transform;
  const prevBoxW = pageZoomBox.style.width;
  const prevBoxH = pageZoomBox.style.height;
  pageScaler.style.transform = "none";
  pageZoomBox.style.width = "";
  pageZoomBox.style.height = "";
  pageFrame.classList.add("exporting-pdf");
  if (showPageNum) footerPageNumSpan.textContent = "";

  const format = currentPageSize === "legal" ? [215.9, 355.6] : (currentPageSize === "letter" ? "letter" : "a4");
  const opt = {
    margin: 0, filename: fileName,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    pagebreak: { mode: ["css", "legacy"], after: ".page-break" },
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
    await saveBlobFile(pdf.output("blob"), fileName, "application/pdf");
  } finally {
    pageFrame.classList.remove("exporting-pdf");
    if (showPageNum) footerPageNumSpan.textContent = "Page 1";
    pageScaler.style.transform = prevTransform;
    pageZoomBox.style.width = prevBoxW;
    pageZoomBox.style.height = prevBoxH;
  }
});

document.getElementById("btnPrint").addEventListener("click", triggerPrint);

document.getElementById("btnDocx").addEventListener("click", async () => {
  const fileName = (docTitle.value.trim() || "document") + ".docx";
  const bgColor = document.getElementById("pageColor").value || "#ffffff";
  const pageSizeCss = currentPageSize === "legal" ? "215.9mm 355.6mm" : (currentPageSize === "letter" ? "215.9mm 279.4mm" : "210mm 297mm");

  const headerTxt = pageHeaderEl.innerHTML.trim();
  const footerTxt = footerTextSpan.innerHTML.trim();
  const leftNoteTxt = leftMarginNote.innerText.trim() ? leftMarginNote.innerHTML : "";

  const headerHtml = headerTxt ? `<p style="font-size:9.5pt;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;">${headerTxt}</p>` : "";
  const footerHtml = footerTxt ? `<p style="font-size:9.5pt;color:#555;border-top:1px solid #ddd;padding-top:4px;">${footerTxt}</p>` : "";

  const bodyContent = leftNoteTxt
    ? `<table style="width:100%;border:none;border-collapse:collapse;">
         <tr>
           <td style="width:24%;vertical-align:top;border:none;font-size:9.5pt;padding-right:10px;">${leftNoteTxt}</td>
           <td style="width:76%;vertical-align:top;border:none;">${page.innerHTML}</td>
         </tr>
       </table>`
    : page.innerHTML;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <style>
          @page { size: ${pageSizeCss} ${currentOrientation}; margin: ${currentMargins.top}mm ${currentMargins.right}mm ${currentMargins.bottom}mm ${currentMargins.left}mm; }
          body { background-color: ${bgColor}; font-family: 'Noto Sans Bengali', 'Times New Roman', serif; font-size: 12pt; line-height: 1.6; }
          table { border-collapse: collapse; width: 100%; }
          td, th { border: 1px solid #555; padding: 6px; }
        </style>
      </head>
      <body bgcolor="${bgColor}">${headerHtml}${bodyContent}${footerHtml}</body>
    </html>
  `;

  const converted = window.htmlDocx.asBlob(htmlContent, {
    orientation: currentOrientation,
    margins: {
      top: Math.round(currentMargins.top * 56.7),
      right: Math.round(currentMargins.right * 56.7),
      bottom: Math.round(currentMargins.bottom * 56.7),
      left: leftNoteTxt ? 720 : Math.round(currentMargins.left * 56.7)
    }
  });

  await saveBlobFile(converted, fileName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
});

docTitle.addEventListener("input", saveDoc);

initDocsStore();
window.addEventListener("load", fitToScreen);
window.addEventListener("resize", () => {
  if (window.innerWidth !== lastWinWidth) {
    lastWinWidth = window.innerWidth;
    fitToScreen();
  }
});
