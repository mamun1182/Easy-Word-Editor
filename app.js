const $ = id => document.getElementById(id);
const ribbonEl = $("ribbon"), btnToggleTools = $("btnToggleTools"), btnAutoHide = $("btnAutoHide");
const rulerGrid = $("rulerGrid"), rulerCorner = $("rulerCorner"), topRulerTicks = $("topRulerTicks"), leftRulerTicks = $("leftRulerTicks");
const marginDragToast = $("marginDragToast"), pageFrame = $("pageFrame"), page = $("page"), leftMarginNote = $("leftMarginNote");
const stampSpaceLabel = $("stampSpaceLabel"), btnStampMenu = $("btnStampMenu"), pageHeaderEl = $("pageHeader"), pageFooterEl = $("pageFooter");
const footerTextSpan = $("footerTextSpan"), footerPageNumSpan = $("footerPageNumSpan"), pageZoomBox = $("pageZoomBox"), pageScaler = $("pageScaler");
const workspace = $("workspace"), docTitle = $("docTitle"), saveStatus = $("saveStatus"), avroPreview = $("avroPreview");
const btnAvroToggle = $("btnAvroToggle"), avroStateText = $("avroStateText"), lineToolbar = $("lineToolbar"), lineColorPicker = $("lineColorPicker");
const imgToolbar = $("imgToolbar"), shapeToolbar = $("shapeToolbar"), tableToolbar = $("tableToolbar"), btnToggleGuides = $("btnToggleGuides");
const imgResizeOverlay = $("imgResizeOverlay"), imgResizeHandle = $("imgResizeHandle"), btnMultiColor = $("btnMultiColor");
const btnUndo = $("btnUndo"), btnRedo = $("btnRedo");

let avroEnabled = true, currentZoom = 1, lastWinWidth = window.innerWidth, savedRange = null;
let selectedImg = null, selectedImgBox = null, selectedShapeBox = null, selectedCell = null, selectedLine = null, lastActiveEditor = page;
let multiColorMode = "off", rainbowHue = 0;
let toolsCollapsed = localStorage.getItem("easyword_tools_collapsed") === "1";
let autoHideTools = localStorage.getItem("easyword_autohide") === "1";
let rulerUnit = localStorage.getItem("easyword_ruler_unit") || "cm";

let docsStore = [], activeDocId = null, activeFolderTab = "drafts";
let currentPageSize = "a4", customPageW = 210, customPageH = 297, currentOrientation = "portrait";
let currentMargins = { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 }, currentGutter = 0, currentBorder = "none";
let currentLineSpacing = "1.35", currentParaBefore = 0, currentParaAfter = 0, currentFirstIndent = 0;
let showPageNum = false, showGuides = true, stampEnabled = false, stampHeightMm = 95;

workspace.style.touchAction = "pan-x pan-y";
document.execCommand("defaultParagraphSeparator", false, "p");

// ↩️ কাস্টম আনডু ও রিডু (Undo / Redo History Stack)
let historyStack = [], historyIdx = -1, isRestoringHistory = false, historyDebounce = null;

function updateHistoryButtons() {
  if (btnUndo) btnUndo.disabled = historyIdx <= 0;
  if (btnRedo) btnRedo.disabled = historyIdx >= historyStack.length - 1;
}

function getEditorSnapshot() {
  return {
    html: page.innerHTML,
    leftMarginHtml: leftMarginNote.innerHTML,
    headerHtml: pageHeaderEl.innerHTML,
    footerHtml: footerTextSpan.innerHTML
  };
}

function resetHistoryStack() {
  clearTimeout(historyDebounce);
  historyStack = [getEditorSnapshot()];
  historyIdx = 0;
  updateHistoryButtons();
}

function pushHistoryNow() {
  if (isRestoringHistory) return;
  clearTimeout(historyDebounce);
  const snap = getEditorSnapshot();
  const cur = historyStack[historyIdx];
  if (cur && cur.html === snap.html && cur.leftMarginHtml === snap.leftMarginHtml && cur.headerHtml === snap.headerHtml && cur.footerHtml === snap.footerHtml) {
    return;
  }
  historyStack = historyStack.slice(0, historyIdx + 1);
  historyStack.push(snap);
  if (historyStack.length > 60) historyStack.shift();
  historyIdx = historyStack.length - 1;
  updateHistoryButtons();
}

function scheduleHistoryPush() {
  if (isRestoringHistory) return;
  clearTimeout(historyDebounce);
  historyDebounce = setTimeout(pushHistoryNow, 350);
}

function restoreSnapshot(snap) {
  if (!snap) return;
  isRestoringHistory = true;
  clearLineSelection(); clearImgSelection(); clearShapeSelection();
  page.innerHTML = snap.html;
  leftMarginNote.innerHTML = snap.leftMarginHtml;
  pageHeaderEl.innerHTML = snap.headerHtml;
  footerTextSpan.innerHTML = snap.footerHtml;
  isRestoringHistory = false;
  updateStats();
  saveDoc();
  updateHistoryButtons();
  page.focus();
  const sel = window.getSelection();
  if (sel) {
    const r = document.createRange();
    r.selectNodeContents(page);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
    savedRange = r.cloneRange();
  }
}

function performUndo() {
  if (historyIdx > 0) {
    historyIdx--;
    restoreSnapshot(historyStack[historyIdx]);
  }
}

function performRedo() {
  if (historyIdx < historyStack.length - 1) {
    historyIdx++;
    restoreSnapshot(historyStack[historyIdx]);
  }
}

btnUndo.onclick = performUndo;
btnRedo.onclick = performRedo;

// ০. টুলবার হাইড
function syncRibbonCollapseUI() {
  ribbonEl.classList.toggle("tools-collapsed", toolsCollapsed);
  btnToggleTools.textContent = toolsCollapsed ? "🔽 টুলস" : "🔼 টুলস";
  btnAutoHide.classList.toggle("active", autoHideTools);
  localStorage.setItem("easyword_tools_collapsed", toolsCollapsed ? "1" : "0");
  localStorage.setItem("easyword_autohide", autoHideTools ? "1" : "0");
}
btnToggleTools.onclick = () => { toolsCollapsed = !toolsCollapsed; syncRibbonCollapseUI(); };
btnAutoHide.onclick = () => { autoHideTools = !autoHideTools; if (autoHideTools) toolsCollapsed = true; syncRibbonCollapseUI(); };
syncRibbonCollapseUI();

// ১. থিম
function applyTheme(t) {
  document.body.classList.remove("theme-blue", "theme-green", "theme-purple", "theme-crimson", "theme-sepia", "theme-dark");
  if (t && t !== "blue") document.body.classList.add("theme-" + t);
  localStorage.setItem("easyword_theme", t || "blue");
}
applyTheme(localStorage.getItem("easyword_theme") || "blue");
$("btnThemeMenu").onclick = () => $("themeModal").classList.add("open");
$("btnCloseTheme").onclick = () => $("themeModal").classList.remove("open");
$("themeGrid").onclick = e => { const c = e.target.closest(".theme-card"); if (c) { applyTheme(c.dataset.theme); $("themeModal").classList.remove("open"); } };

// ২. ফন্ট ম্যানেজার
const GH_BF = "https://cdn.jsdelivr.net/gh/hmoazzem/bangla-fonts@master/";
const GF_BASE = "https://fonts.googleapis.com/css2?family=";
const DOWNLOADABLE_FONTS = [
  ["AdorshoLipi", "AdorshoLipi (বাংলা)", "ttf", GH_BF + "AdorshoLipi_20-07-2007.ttf", "আমার সোনার বাংলা"],
  ["Kalpurush", "Kalpurush (সুতন্নী স্টাইল)", "ttf", GH_BF + "kalpurush.ttf", "আমার সোনার বাংলা"],
  ["Nikosh", "Nikosh (সরকারি/আদালত)", "ttf", GH_BF + "Nikosh.ttf", "বিজ্ঞ আদালত"],
  ["SolaimanLipi", "SolaimanLipi (বাংলা)", "ttf", GH_BF + "SolaimanLipi_20-04-07.ttf", "আমার সোনার বাংলা"],
  ["Siyamrupali", "Siyam Rupali (বাংলা)", "ttf", GH_BF + "Siyamrupali.ttf", "আমার সোনার বাংলা"],
  ["Akaash", "Akaash (বাংলা)", "ttf", GH_BF + "akaashnormal.ttf", "আমার সোনার বাংলা"],
  ["Mitra", "Mitra (বাংলা)", "ttf", GH_BF + "mitra.ttf", "আমার সোনার বাংলা"],
  ["Mukti Narrow", "Mukti Narrow (বাংলা)", "ttf", GH_BF + "muktinarrow.ttf", "আমার সোনার বাংলা"],
  ["Noto Serif Bengali", "Noto Serif Bengali", "gf", GF_BASE + "Noto+Serif+Bengali:wght@400;700&display=swap", "আমার সোনার বাংলা"],
  ["Baloo Da 2", "Baloo Da 2 (বাংলা)", "gf", GF_BASE + "Baloo+Da+2:wght@500;700&display=swap", "আমার সোনার বাংলা"],
  ["Galada", "Galada (স্টাইলিশ বাংলা)", "gf", GF_BASE + "Galada&display=swap", "আমার সোনার বাংলা"],
  ["Anek Bangla", "Anek Bangla (বাংলা)", "gf", GF_BASE + "Anek+Bangla:wght@400;700&display=swap", "আমার সোনার বাংলা"],
  ["Mina", "Mina (বাংলা)", "gf", GF_BASE + "Mina:wght@400;700&display=swap", "আমার সোনার বাংলা"],
  ["Atma", "Atma (হাতের লেখা বাংলা)", "gf", GF_BASE + "Atma:wght@500;700&display=swap", "আমার সোনার বাংলা"],
  ["Satisfy", "Satisfy (Corsiva স্টাইল)", "gf", GF_BASE + "Satisfy&display=swap", "Easy Word Editor"],
  ["Playfair Display", "Playfair Display (Eng)", "gf", GF_BASE + "Playfair+Display:wght@500;700&display=swap", "Easy Word Editor"],
  ["Cinzel", "Cinzel (অফিসিয়াল Eng)", "gf", GF_BASE + "Cinzel:wght@500;700&display=swap", "Easy Word Editor"],
  ["Pacifico", "Pacifico (Cursive Eng)", "gf", GF_BASE + "Pacifico&display=swap", "Easy Word Editor"],
  ["Lobster", "Lobster (Stylish Eng)", "gf", GF_BASE + "Lobster&display=swap", "Easy Word Editor"],
  ["Montserrat", "Montserrat (Modern Eng)", "gf", GF_BASE + "Montserrat:wght@400;700&display=swap", "Easy Word Editor"]
];
let customFontsMap = {};

function openFontDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("easyword_fonts_db", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("fonts")) r.result.createObjectStore("fonts", { keyPath: "name" }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function saveFontToDB(name, data) {
  const db = await openFontDB();
  return new Promise((res, rej) => {
    const tx = db.transaction("fonts", "readwrite");
    tx.objectStore("fonts").put({ name, data });
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function getAllFontsFromDB() {
  try {
    const db = await openFontDB();
    return await new Promise(res => {
      const rq = db.transaction("fonts", "readonly").objectStore("fonts").getAll();
      rq.onsuccess = () => res(rq.result || []); rq.onerror = () => res([]);
    });
  } catch (e) { return []; }
}
async function deleteFontFromDB(name) {
  const db = await openFontDB();
  return new Promise(res => { const tx = db.transaction("fonts", "readwrite"); tx.objectStore("fonts").delete(name); tx.oncomplete = res; });
}
function registerFontStyleTag() {
  $("customFontsStyle").textContent = Object.values(customFontsMap).map(f => "@font-face{font-family:'" + f.name + "';src:url('" + f.blobUrl + "');font-display:swap;}").join("\n");
}
function refreshFontDropdown() {
  const sel = $("fontFamily");
  const old = sel.querySelector('optgroup[label="ইনস্টল করা ফন্ট"]'); if (old) old.remove();
  const names = Object.keys(customFontsMap);
  if (names.length) {
    const grp = document.createElement("optgroup"); grp.label = "ইনস্টল করা ফন্ট";
    names.forEach(n => { const o = document.createElement("option"); o.value = "'" + n + "','Noto Sans Bengali',sans-serif"; o.textContent = n + " (Custom)"; grp.appendChild(o); });
    sel.appendChild(grp);
  }
}
(async () => {
  (await getAllFontsFromDB()).forEach(it => { if (it.data) customFontsMap[it.name] = { name: it.name, blobUrl: URL.createObjectURL(new Blob([it.data])) }; });
  registerFontStyleTag(); refreshFontDropdown();
})();

function renderInstalledFonts() {
  const box = $("installedFontsList"); box.innerHTML = "";
  Array.from($("fontFamily").querySelectorAll("option")).forEach(opt => {
    const clean = opt.textContent.replace(" (Custom)", ""), isC = !!customFontsMap[clean];
    const d = document.createElement("div"); d.className = "doc-item";
    d.innerHTML = '<div class="doc-item-info"><span class="doc-item-title" style="font-family:' + opt.value + ';">' + opt.textContent + '</span><span class="doc-item-date" style="font-family:' + opt.value + ';">আমার বাংলা ও English 123</span></div><div class="doc-item-actions"><button type="button" data-a="use">ব্যবহার</button>' + (isC ? '<button type="button" data-a="del">মুছুন</button>' : '') + '</div>';
    d.querySelector('[data-a="use"]').onclick = () => { $("fontFamily").value = opt.value; (lastActiveEditor || page).focus(); document.execCommand("fontName", false, opt.value); pushHistoryNow(); saveDoc(); $("fontModal").classList.remove("open"); };
    const del = d.querySelector('[data-a="del"]');
    if (del) del.onclick = async () => {
      if (!confirm('"' + clean + '" মুছবেন?')) return;
      await deleteFontFromDB(clean);
      if (customFontsMap[clean]) { URL.revokeObjectURL(customFontsMap[clean].blobUrl); delete customFontsMap[clean]; }
      registerFontStyleTag(); refreshFontDropdown(); renderInstalledFonts();
    };
    box.appendChild(d);
  });
}

function renderDownloadFonts() {
  const box = $("downloadFontsList"); box.innerHTML = "";
  DOWNLOADABLE_FONTS.forEach(([name, label, type, url, sample]) => {
    const inst = !!customFontsMap[name];
    const d = document.createElement("div"); d.className = "doc-item";
    d.innerHTML = '<div class="doc-item-info"><span class="doc-item-title">' + label + '</span><span class="doc-item-date">' + sample + '</span></div><div class="doc-item-actions"><button type="button">' + (inst ? "✅ ইনস্টলড" : "⬇️ ডাউনলোড") + '</button></div>';
    const btn = d.querySelector("button");
    btn.onclick = async () => {
      if (inst) { const v = "'" + name + "','Noto Sans Bengali',sans-serif"; $("fontFamily").value = v; (lastActiveEditor || page).focus(); document.execCommand("fontName", false, v); pushHistoryNow(); $("fontModal").classList.remove("open"); return; }
      btn.disabled = true; btn.textContent = "নামছে...";
      try {
        let buf;
        if (type === "ttf") { const r = await fetch(url); if (!r.ok) throw new Error("নেটওয়ার্ক এরর"); buf = await r.arrayBuffer(); }
        else {
          const css = await (await fetch(url)).text();
          const urls = css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g);
          if (!urls || !urls.length) throw new Error("ফন্ট মেলেনি");
          buf = await (await fetch(urls[urls.length - 1])).arrayBuffer();
        }
        await saveFontToDB(name, buf);
        customFontsMap[name] = { name, blobUrl: URL.createObjectURL(new Blob([buf])) };
        registerFontStyleTag(); refreshFontDropdown(); renderDownloadFonts(); renderInstalledFonts();
        alert('"' + name + '" ডাউনলোড ও ইনস্টল হয়েছে!');
      } catch (err) { btn.disabled = false; btn.textContent = "⬇️ ডাউনলোড"; alert("ব্যর্থ: " + err.message); }
    };
    box.appendChild(d);
  });
}

$("btnFontManager").onclick = () => { renderInstalledFonts(); renderDownloadFonts(); $("fontModal").classList.add("open"); };
$("btnCloseFontModal").onclick = () => $("fontModal").classList.remove("open");
$("fontTabs").onclick = e => {
  const b = e.target.closest(".ftab"); if (!b) return;
  document.querySelectorAll("#fontTabs .ftab").forEach(x => x.classList.toggle("active", x === b));
  const t = b.dataset.ftab;
  $("fontTabInstalled").style.display = t === "installed" ? "flex" : "none";
  $("fontTabDownload").style.display = t === "download" ? "flex" : "none";
  $("fontTabUpload").style.display = t === "upload" ? "flex" : "none";
};
$("customFontFileInput").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const name = $("customFontNameInput").value.trim() || f.name.replace(/\.[^.]+$/, "");
  try {
    const buf = await f.arrayBuffer();
    await saveFontToDB(name, buf);
    if (customFontsMap[name]) URL.revokeObjectURL(customFontsMap[name].blobUrl);
    customFontsMap[name] = { name, blobUrl: URL.createObjectURL(new Blob([buf])) };
    registerFontStyleTag(); refreshFontDropdown(); renderInstalledFonts();
    $("customFontStatus").style.display = "block"; $("customFontStatus").textContent = '✅ "' + name + '" ইনস্টল হয়েছে!';
    $("customFontNameInput").value = "";
  } catch (err) { alert("এরর: " + err.message); }
  e.target.value = "";
};

// ৩. 🌈 আনলিমিটেড মাল্টি-কালার (৩৬০° সব রঙ)
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(Math.min((n + h / 30) % 12 - 3, 9 - (n + h / 30) % 12, 1), -1))).toString(16).padStart(2, "0");
  return "#" + f(0) + f(8) + f(4);
}
function nextRainbowHex() { rainbowHue = (rainbowHue + 31) % 360; return hslToHex(rainbowHue, 88, 42); }
function splitGraphemes(str) {
  if (typeof Intl !== "undefined" && Intl.Segmenter) return Array.from(new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(str), x => x.segment);
  return Array.from(str);
}
function makeColoredHtml(word, perLetter = true) {
  if (!perLetter) return '<span style="color:' + nextRainbowHex() + ';">' + word.replace(/</g, "&lt;") + '</span>';
  return splitGraphemes(word).map(ch => /^\s+$/.test(ch) ? ch : '<span style="color:' + nextRainbowHex() + ';">' + ch.replace(/</g, "&lt;") + '</span>').join("");
}

btnMultiColor.onclick = () => { captureCursor(); $("multiColorModal").classList.add("open"); };
$("btnCloseMultiColor").onclick = () => $("multiColorModal").classList.remove("open");
document.querySelectorAll("[data-mc-mode]").forEach(b => b.onclick = () => {
  multiColorMode = b.dataset.mcMode;
  btnMultiColor.classList.toggle("active", multiColorMode !== "off");
  btnMultiColor.textContent = multiColorMode === "letter" ? "🌈 অক্ষর" : (multiColorMode === "word" ? "🎨 শব্দ" : "🌈 রঙিন");
  $("multiColorModal").classList.remove("open"); (lastActiveEditor || page).focus();
});
$("btnApplyRainbowSel").onclick = () => {
  $("multiColorModal").classList.remove("open"); (lastActiveEditor || page).focus();
  const sel = window.getSelection(); if (savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }
  if (!sel.rangeCount || sel.isCollapsed) return alert("আগে কিছু লেখা সিলেক্ট করুন!");
  document.execCommand("insertHTML", false, makeColoredHtml(sel.toString(), true)); pushHistoryNow(); saveDoc();
};
$("btnApplyGradientSel").onclick = () => {
  $("multiColorModal").classList.remove("open"); (lastActiveEditor || page).focus();
  const sel = window.getSelection(); if (savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }
  if (!sel.rangeCount || sel.isCollapsed) return alert("আগে কিছু লেখা সিলেক্ট করুন!");
  document.execCommand("insertHTML", false, '<span style="background:linear-gradient(90deg,#dc2626,#ea580c,#16a34a,#2563eb,#9333ea);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-weight:700;">' + sel.toString().replace(/</g, "&lt;") + '</span>');
  pushHistoryNow(); saveDoc();
};

// ৪. ফাইল ম্যানেজার ও সেভ + নতুন ব্ল্যাংক পেজ
function makeNewDocObject(title = "নতুন ডকুমেন্ট", html = "<p>এখানে লেখা শুরু করুন...</p>") {
  return {
    id: "doc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    title, html, leftMarginHtml: "", headerHtml: "", footerHtml: "", updatedAt: Date.now(),
    pageSize: "a4", customPageW: 210, customPageH: 297, orientation: "portrait",
    margins: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 }, gutter: 0,
    pageColor: "#ffffff", pageBorder: "none", lineSpacing: "1.35", paraBefore: 0, paraAfter: 0, firstIndent: 0,
    showPageNum: false, showGuides: true, stampEnabled: false, stampHeightMm: 95
  };
}
function initDocsStore() {
  try { docsStore = JSON.parse(localStorage.getItem("easyword_docs_v1") || "[]"); } catch (e) { docsStore = []; }
  if (!Array.isArray(docsStore) || !docsStore.length) docsStore = [makeNewDocObject()];
  const found = docsStore.find(d => d.id === localStorage.getItem("easyword_active_id"));
  openDocById(found ? found.id : docsStore[0].id);
}
function openDocById(id) {
  const d = docsStore.find(x => x.id === id); if (!d) return;
  activeDocId = d.id; localStorage.setItem("easyword_active_id", activeDocId);
  docTitle.value = d.title || "নতুন ডকুমেন্ট"; page.innerHTML = d.html || "<p><br></p>";
  leftMarginNote.innerHTML = d.leftMarginHtml || ""; pageHeaderEl.innerHTML = d.headerHtml || ""; footerTextSpan.innerHTML = d.footerHtml || "";
  currentPageSize = d.pageSize || "a4"; customPageW = d.customPageW || 210; customPageH = d.customPageH || 297;
  currentOrientation = d.orientation || "portrait"; currentMargins = d.margins || { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 };
  currentGutter = d.gutter || 0; currentBorder = d.pageBorder || "none"; currentLineSpacing = d.lineSpacing || "1.35";
  currentParaBefore = d.paraBefore || 0; currentParaAfter = d.paraAfter || 0; currentFirstIndent = d.firstIndent || 0;
  showPageNum = !!d.showPageNum; showGuides = d.showGuides !== undefined ? d.showGuides : true;
  stampEnabled = !!d.stampEnabled; stampHeightMm = d.stampHeightMm || 95;
  const pc = d.pageColor || "#ffffff"; pageFrame.style.backgroundColor = pc; $("pageColor").value = pc;
  clearLineSelection(); clearImgSelection(); clearShapeSelection();
  applyParagraphSpacing(); applyPageSetup(); updateStats();
  resetHistoryStack();
}
function updateFooterEmptyState() { pageFooterEl.classList.toggle("empty-footer", !footerTextSpan.innerText.trim() && !showPageNum); }
function saveDoc() {
  const i = docsStore.findIndex(d => d.id === activeDocId); if (i === -1) return;
  updateFooterEmptyState();
  docsStore[i] = {
    ...docsStore[i], title: docTitle.value || "নতুন ডকুমেন্ট", html: page.innerHTML,
    leftMarginHtml: leftMarginNote.innerHTML, headerHtml: pageHeaderEl.innerHTML, footerHtml: footerTextSpan.innerHTML,
    updatedAt: Date.now(), pageSize: currentPageSize, customPageW, customPageH, orientation: currentOrientation,
    margins: currentMargins, gutter: currentGutter, pageColor: $("pageColor").value, pageBorder: currentBorder,
    lineSpacing: currentLineSpacing, paraBefore: currentParaBefore, paraAfter: currentParaAfter, firstIndent: currentFirstIndent,
    showPageNum, showGuides, stampEnabled, stampHeightMm
  };
  try { localStorage.setItem("easyword_docs_v1", JSON.stringify(docsStore)); saveStatus.textContent = "সেভড"; setTimeout(() => saveStatus.textContent = "অটো", 900); }
  catch (e) { saveStatus.textContent = "মেমোরি পূর্ণ"; }
}

function insertNewBlankPage() {
  const pb = document.createElement("div");
  pb.className = "page-break";
  pb.setAttribute("contenteditable", "false");
  pb.innerHTML = '<span>📄 নতুন পেজ</span><button type="button" class="pb-del" title="পেজ ব্রেক মুছুন">×</button>';
  const nextP = document.createElement("p");
  nextP.innerHTML = "<br>";

  page.focus();
  const sel = window.getSelection();
  let ref = null;
  if (savedRange && page.contains(savedRange.commonAncestorContainer)) {
    const startEl = savedRange.startContainer.nodeType === 1 ? savedRange.startContainer : savedRange.startContainer.parentElement;
    ref = startEl?.closest("p,h1,h2,h3,ul,ol,table,.doc-line-row,.doc-shape-wrap,.callout-box,.page-break");
  } else if (sel.rangeCount && page.contains(sel.anchorNode)) {
    const startEl = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    ref = startEl?.closest("p,h1,h2,h3,ul,ol,table,.doc-line-row,.doc-shape-wrap,.callout-box,.page-break");
  }

  if (ref && ref !== page && page.contains(ref)) {
    ref.after(pb);
    pb.after(nextP);
  } else {
    page.appendChild(pb);
    page.appendChild(nextP);
  }

  const r = document.createRange();
  r.setStart(nextP, 0);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
  savedRange = r.cloneRange();
  lastActiveEditor = page;
  nextP.scrollIntoView({ behavior: "smooth", block: "center" });
  pushHistoryNow();
  updateStats();
  saveDoc();
}

function openFreshBlankDocument() {
  saveDoc();
  const nd = makeNewDocObject("নতুন ডকুমেন্ট", "<p><br></p>");
  docsStore.unshift(nd);
  openDocById(nd.id);
  page.focus();
  const sel = window.getSelection(), p = page.querySelector("p");
  if (sel && p) {
    const r = document.createRange();
    r.setStart(p, 0);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    savedRange = r.cloneRange();
  }
}

$("btnNewPageMenu").onclick = () => { captureCursor(); $("newPageModal").classList.add("open"); };
$("btnCloseNewPage").onclick = () => $("newPageModal").classList.remove("open");
$("btnAddBlankPageAfter").onclick = () => { $("newPageModal").classList.remove("open"); insertNewBlankPage(); };
$("btnOpenFreshBlankDoc").onclick = () => { $("newPageModal").classList.remove("open"); openFreshBlankDocument(); };

$("btnSaveMenu").onclick = () => { saveDoc(); $("saveModalTitle").value = docTitle.value.trim() || "নতুন ডকুমেন্ট"; $("saveModal").classList.add("open"); };
$("btnCloseSaveModal").onclick = () => $("saveModal").classList.remove("open");
$("btnSaveDraftOnly").onclick = () => { docTitle.value = $("saveModalTitle").value.trim() || "নতুন ডকুমেন্ট"; saveDoc(); $("saveModal").classList.remove("open"); alert("ড্রাফট ফোল্ডারে সেভ হয়েছে!"); };
$("btnSaveAsWord").onclick = () => { docTitle.value = $("saveModalTitle").value.trim() || "নতুন ডকুমেন্ট"; saveDoc(); $("saveModal").classList.remove("open"); exportWordDoc(); };
$("btnSaveAsPdf").onclick = () => { docTitle.value = $("saveModalTitle").value.trim() || "নতুন ডকুমেন্ট"; saveDoc(); $("saveModal").classList.remove("open"); exportPdfDoc(); };

function getBrowserExportsLog(f) { try { return JSON.parse(localStorage.getItem("easyword_exports_log") || "[]").filter(x => x.folder === f); } catch (e) { return []; } }
function addBrowserExportLog(folder, name, size) {
  try {
    const a = JSON.parse(localStorage.getItem("easyword_exports_log") || "[]").filter(x => !(x.folder === folder && x.name === name));
    a.unshift({ folder, name, size, modified: Date.now() }); localStorage.setItem("easyword_exports_log", JSON.stringify(a.slice(0, 60)));
  } catch (e) {}
}
function removeBrowserExportLog(folder, name) {
  try { localStorage.setItem("easyword_exports_log", JSON.stringify(JSON.parse(localStorage.getItem("easyword_exports_log") || "[]").filter(x => !(x.folder === folder && x.name === name)))); } catch (e) {}
}
function fmtBytes(b) { return !b ? "" : b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB"; }

function renderDocsList() {
  const q = ($("docSearchInput").value || "").trim().toLowerCase(), box = $("docsList"); box.innerHTML = "";
  if (activeFolderTab === "drafts") {
    $("draftActionsRow").style.display = "flex"; $("folderHint").style.display = "none";
    const list = [...docsStore].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).filter(d => !q || (d.title || "").toLowerCase().includes(q));
    if (!list.length) return void (box.innerHTML = '<p style="text-align:center;opacity:0.7;">কোনো ড্রাফট নেই।</p>');
    list.forEach(d => {
      const it = document.createElement("div"); it.className = "doc-item" + (d.id === activeDocId ? " active-doc" : "");
      const dt = new Date(d.updatedAt || Date.now()).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      it.innerHTML = '<div class="doc-item-info"><span class="doc-item-title">📝 ' + d.title + '</span><span class="doc-item-date">' + dt + '</span></div><div class="doc-item-actions"><button data-a="open">খুলুন</button><button data-a="dup">কপি</button><button data-a="del">মুছুন</button></div>';
      it.querySelector('[data-a="open"]').onclick = () => { openDocById(d.id); $("docsModal").classList.remove("open"); };
      it.querySelector('[data-a="dup"]').onclick = () => { const cp = { ...d, id: makeNewDocObject().id, title: d.title + " (কপি)", updatedAt: Date.now() }; docsStore.unshift(cp); openDocById(cp.id); renderDocsList(); };
      it.querySelector('[data-a="del"]').onclick = () => { if (docsStore.length <= 1) return alert("অন্তত ১টি ডকুমেন্ট থাকতে হবে!"); if (confirm('"' + d.title + '" মুছবেন?')) { docsStore = docsStore.filter(x => x.id !== d.id); if (activeDocId === d.id) openDocById(docsStore[0].id); else saveDoc(); renderDocsList(); } };
      box.appendChild(it);
    });
    return;
  }
  const sub = activeFolderTab === "pdf" ? "PDF" : "Word", mime = activeFolderTab === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  $("draftActionsRow").style.display = "none"; $("folderHint").style.display = "block"; $("folderHint").textContent = "📁 My Files: Downloads / EasyWordEditor / " + sub;
  let files = [];
  if (window.AndroidOffice && window.AndroidOffice.listExports) { try { files = JSON.parse(window.AndroidOffice.listExports(sub) || "[]"); } catch (e) {} }
  else files = getBrowserExportsLog(sub);
  const flt = q ? files.filter(f => (f.name || "").toLowerCase().includes(q)) : files;
  if (!flt.length) return void (box.innerHTML = '<p style="text-align:center;opacity:0.7;">' + sub + ' ফোল্ডার খালি।</p>');
  flt.forEach(f => {
    const it = document.createElement("div"); it.className = "doc-item";
    const dt = new Date(f.modified || Date.now()).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    let btns = "";
    if (window.AndroidOffice && window.AndroidOffice.openExport) {
      if (activeFolderTab === "word") btns += '<button data-a="edit">এডিট</button>';
      btns += '<button data-a="view">খুলুন</button><button data-a="share">শেয়ার</button>';
    }
    btns += '<button data-a="del">মুছুন</button>';
    it.innerHTML = '<div class="doc-item-info"><span class="doc-item-title">' + (activeFolderTab === "pdf" ? "📕" : "📘") + ' ' + f.name + '</span><span class="doc-item-date">' + dt + ' • ' + fmtBytes(f.size) + '</span></div><div class="doc-item-actions">' + btns + '</div>';
    if (it.querySelector('[data-a="view"]')) it.querySelector('[data-a="view"]').onclick = () => window.AndroidOffice.openExport(sub, f.name, mime);
    if (it.querySelector('[data-a="share"]')) it.querySelector('[data-a="share"]').onclick = () => window.AndroidOffice.shareExport(sub, f.name, mime);
    if (it.querySelector('[data-a="edit"]')) it.querySelector('[data-a="edit"]').onclick = async () => {
      try {
        const b64 = window.AndroidOffice.readExportBase64(sub, f.name); if (!b64) return alert("পড়া যায়নি");
        const bin = atob(b64), bytes = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
        const res = await window.mammoth.convertToHtml({ arrayBuffer: bytes.buffer });
        const nd = makeNewDocObject(f.name.replace(/\.docx$/i, ""), res.value || "<p><br></p>");
        docsStore.unshift(nd); openDocById(nd.id); $("docsModal").classList.remove("open");
      } catch (err) { alert("এরর: " + err.message); }
    };
    it.querySelector('[data-a="del"]').onclick = () => {
      if (!confirm('"' + f.name + '" মুছবেন?')) return;
      if (window.AndroidOffice && window.AndroidOffice.deleteExport) window.AndroidOffice.deleteExport(sub, f.name);
      else removeBrowserExportLog(sub, f.name);
      renderDocsList();
    };
    box.appendChild(it);
  });
}

$("folderTabs").onclick = e => { const b = e.target.closest(".ftab"); if (!b) return; activeFolderTab = b.dataset.tab; document.querySelectorAll("#folderTabs .ftab").forEach(t => t.classList.toggle("active", t === b)); renderDocsList(); };
$("btnDocsMenu").onclick = () => { saveDoc(); renderDocsList(); $("docsModal").classList.add("open"); };
$("btnCloseDocs").onclick = () => $("docsModal").classList.remove("open");
$("docSearchInput").oninput = renderDocsList;
$("btnNewDoc").onclick = () => { $("docsModal").classList.remove("open"); openFreshBlankDocument(); };
$("importDocInput").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    let html = "";
    if (f.name.toLowerCase().endsWith(".docx")) html = (await window.mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() })).value || "<p><br></p>";
    else if (/\.html?$/i.test(f.name)) html = await f.text();
    else html = (await f.text()).split(/\r?\n/).map(l => '<p>' + (l ? l.replace(/</g, "&lt;") : "<br>") + '</p>').join("");
    const nd = makeNewDocObject(f.name.replace(/\.[^.]+$/, ""), html);
    docsStore.unshift(nd); openDocById(nd.id); $("docsModal").classList.remove("open");
  } catch (err) { alert("ফাইল খোলা যায়নি: " + err.message); }
  e.target.value = "";
};

// ৫. কার্সার ও জুম
function captureCursor() { const s = window.getSelection(); if (s.rangeCount > 0 && pageFrame.contains(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange(); }
function insertHtmlAtCursor(html) {
  (lastActiveEditor || page).focus();
  const s = window.getSelection(); if (savedRange) { s.removeAllRanges(); s.addRange(savedRange); }
  document.execCommand("insertHTML", false, html); captureCursor(); pushHistoryNow(); updateStats(); saveDoc();
}
function syncZoomBoxSize() {
  const w = pageScaler.offsetWidth, h = pageScaler.offsetHeight;
  if (w > 0 && h > 0) { pageZoomBox.style.width = Math.round(w * currentZoom) + "px"; pageZoomBox.style.height = Math.round(h * currentZoom) + "px"; }
}
function applyZoom(z) { currentZoom = Math.max(0.3, Math.min(2.5, z)); pageScaler.style.transform = "scale(" + currentZoom + ")"; syncZoomBoxSize(); $("zoomLabel").textContent = Math.round(currentZoom * 100) + "%"; }
function fitToScreen() { const aw = workspace.clientWidth - 20, rw = pageScaler.offsetWidth; applyZoom(rw > 0 && aw < rw ? aw / rw : 1); }
if (typeof ResizeObserver !== "undefined") new ResizeObserver(syncZoomBoxSize).observe(pageScaler);
$("btnZoomIn").onclick = () => applyZoom(currentZoom + 0.15);
$("btnZoomOut").onclick = () => applyZoom(currentZoom - 0.15);
$("btnZoomFit").onclick = fitToScreen;

let isPinching = false, pinchStartDist = 0, pinchStartZoom = 1;
const touchDist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
workspace.addEventListener("touchstart", e => { if (e.touches.length === 2 && !activeDragSide && !isResizingBox) { if (e.cancelable) e.preventDefault(); isPinching = true; pinchStartDist = touchDist(e.touches); pinchStartZoom = currentZoom; } }, { passive: false });
workspace.addEventListener("touchmove", e => { if (e.touches.length === 2 && !activeDragSide && !isResizingBox) { if (e.cancelable) e.preventDefault(); if (!isPinching || pinchStartDist <= 0) { isPinching = true; pinchStartDist = touchDist(e.touches); pinchStartZoom = currentZoom; return; } applyZoom(pinchStartZoom * (touchDist(e.touches) / pinchStartDist)); } }, { passive: false });
workspace.addEventListener("touchend", e => { if (e.touches.length < 2) { isPinching = false; pinchStartDist = 0; } });
workspace.addEventListener("touchcancel", () => { isPinching = false; pinchStartDist = 0; });

// ৬. রুলার + ৪ দিকের মার্জিন টানা
function getPaperDimMm() {
  let w = 210, h = 297;
  if (currentPageSize === "legal") { w = 215.9; h = 355.6; }
  else if (currentPageSize === "letter") { w = 215.9; h = 279.4; }
  else if (currentPageSize === "foolscap") { w = 215.9; h = 330.2; }
  else if (currentPageSize === "custom") { w = customPageW; h = customPageH; }
  return currentOrientation === "landscape" ? { w: h, h: w } : { w, h };
}
function renderRulers() {
  const dim = getPaperDimMm(), isIn = rulerUnit === "in", step = isIn ? 25.4 : 10, minor = isIn ? 6.35 : 5;
  rulerCorner.textContent = isIn ? "in" : "cm";
  topRulerTicks.style.backgroundImage = "repeating-linear-gradient(to right,#475569 0,#475569 1px,transparent 1px,transparent " + step + "mm),repeating-linear-gradient(to right,#94a3b8 0,#94a3b8 1px,transparent 1px,transparent " + minor + "mm)";
  leftRulerTicks.style.backgroundImage = "repeating-linear-gradient(to bottom,#475569 0,#475569 1px,transparent 1px,transparent " + step + "mm),repeating-linear-gradient(to bottom,#94a3b8 0,#94a3b8 1px,transparent 1px,transparent " + minor + "mm)";
  topRulerTicks.innerHTML = ""; for (let i = 1; i <= Math.floor(dim.w / step); i++) { const s = document.createElement("span"); s.className = "r-num-h"; s.style.left = (i * step) + "mm"; s.textContent = i; topRulerTicks.appendChild(s); }
  leftRulerTicks.innerHTML = ""; for (let i = 1; i <= Math.floor(dim.h / step); i++) { const s = document.createElement("span"); s.className = "r-num-v"; s.style.top = (i * step) + "mm"; s.textContent = i; leftRulerTicks.appendChild(s); }
}
rulerCorner.onclick = () => { rulerUnit = rulerUnit === "cm" ? "in" : "cm"; localStorage.setItem("easyword_ruler_unit", rulerUnit); renderRulers(); };

let activeDragSide = null, dragStartPos = 0, dragStartMm = 0, activeHandleEl = null;
function startMarginDrag(side, cx, cy, el) {
  activeDragSide = side; activeHandleEl = el; if (el) el.classList.add("dragging");
  dragStartPos = (side === "left" || side === "right") ? cx : cy; dragStartMm = currentMargins[side];
  showMarginToast(side, dragStartMm);
}
function showMarginToast(side, mm) {
  const n = { left: "বাম", right: "ডান", top: "উপর", bottom: "নিচ" };
  marginDragToast.textContent = n[side] + " মার্জিন: " + mm.toFixed(1) + " mm (" + (mm / 25.4).toFixed(2) + '")';
  marginDragToast.classList.add("show");
}
function moveMarginDrag(cx, cy) {
  if (!activeDragSide) return;
  const pxMm = 3.779527559 * currentZoom;
  let d = (((activeDragSide === "left" || activeDragSide === "right") ? cx : cy) - dragStartPos) / pxMm;
  if (activeDragSide === "right" || activeDragSide === "bottom") d = -d;
  const next = Math.round(Math.max(5, Math.min(activeDragSide === "top" || activeDragSide === "bottom" ? 110 : 95, dragStartMm + d)) * 2) / 2;
  currentMargins[activeDragSide] = next;
  rulerGrid.style.setProperty("--m-top", currentMargins.top + "mm");
  rulerGrid.style.setProperty("--m-right", currentMargins.right + "mm");
  rulerGrid.style.setProperty("--m-bottom", currentMargins.bottom + "mm");
  rulerGrid.style.setProperty("--m-left", (currentMargins.left + currentGutter) + "mm");
  showMarginToast(activeDragSide, next); updatePageInfoBar(); syncResizeOverlayPosition();
}
function endMarginDrag() {
  if (!activeDragSide) return;
  if (activeHandleEl) activeHandleEl.classList.remove("dragging");
  activeDragSide = null; activeHandleEl = null; marginDragToast.classList.remove("show"); applyPageSetup();
}
document.querySelectorAll("[data-drag]").forEach(el => {
  const side = el.dataset.drag;
  el.onmousedown = e => { e.preventDefault(); e.stopPropagation(); startMarginDrag(side, e.clientX, e.clientY, el); };
  el.addEventListener("touchstart", e => { if (e.touches.length === 1) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); startMarginDrag(side, e.touches[0].clientX, e.touches[0].clientY, el); } }, { passive: false });
});
window.addEventListener("mousemove", e => moveMarginDrag(e.clientX, e.clientY));
window.addEventListener("mouseup", endMarginDrag);
window.addEventListener("touchmove", e => { if (activeDragSide && e.touches.length >= 1) { if (e.cancelable) e.preventDefault(); moveMarginDrag(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
window.addEventListener("touchend", endMarginDrag);
window.addEventListener("touchcancel", endMarginDrag);

// ৭. পেজ সেটআপ, স্ট্যাম্প, স্পেসিং ও ক্রমিক নং (স্মার্ট Backspace ফিক্সসহ)
function updatePageInfoBar() {
  const sz = currentPageSize === "custom" ? (customPageW + "×" + customPageH) : currentPageSize.toUpperCase();
  $("pageInfo").textContent = sz + " (" + (currentOrientation === "portrait" ? "L" : "W") + ") | L:" + currentMargins.left + "mm" + (stampEnabled ? (" | স্ট্যাম্প:" + stampHeightMm + "mm") : "");
}
function applyPageSetup() {
  let cls = "page size-" + currentPageSize + " " + currentOrientation;
  if (showGuides) cls += " show-guides"; if (stampEnabled) cls += " stamp-active";
  pageFrame.className = cls; rulerGrid.classList.toggle("show-guides", showGuides);
  if (currentPageSize === "custom") { const d = getPaperDimMm(); pageFrame.style.width = d.w + "mm"; pageFrame.style.minHeight = d.h + "mm"; }
  else { pageFrame.style.width = ""; pageFrame.style.minHeight = ""; }

  rulerGrid.style.setProperty("--m-top", currentMargins.top + "mm");
  rulerGrid.style.setProperty("--m-right", currentMargins.right + "mm");
  rulerGrid.style.setProperty("--m-bottom", currentMargins.bottom + "mm");
  rulerGrid.style.setProperty("--m-left", (currentMargins.left + currentGutter) + "mm");
  rulerGrid.style.setProperty("--stamp-h", stampEnabled ? (stampHeightMm + "mm") : "0mm");
  pageFrame.style.border = currentBorder === "none" ? "none" : currentBorder;

  renderRulers(); stampSpaceLabel.textContent = stampHeightMm + " mm";
  btnStampMenu.classList.toggle("active", stampEnabled); btnToggleGuides.classList.toggle("active", showGuides);
  footerPageNumSpan.textContent = showPageNum ? "Page 1" : ""; updateFooterEmptyState();
  const d = getPaperDimMm();
  $("dynamicPrintStyle").textContent = "@media print{@page{size:" + d.w + "mm " + d.h + "mm;margin:" + currentMargins.top + "mm 0 " + currentMargins.bottom + "mm 0;}}";
  updatePageInfoBar(); fitToScreen(); saveDoc();
}
btnToggleGuides.onclick = () => { showGuides = !showGuides; applyPageSetup(); };

$("btnStampMinus").onclick = () => { stampHeightMm = Math.max(20, stampHeightMm - 5); applyPageSetup(); };
$("btnStampPlus").onclick = () => { stampHeightMm = Math.min(170, stampHeightMm + 5); applyPageSetup(); };
$("btnStampOff").onclick = () => { stampEnabled = false; applyPageSetup(); };
btnStampMenu.onclick = () => {
  $("chkStampMode").checked = true; $("stampHeightRange").value = Math.min(150, Math.max(40, stampHeightMm));
  $("stampHeightInput").value = stampHeightMm; $("stampRangeLabel").textContent = stampHeightMm + " mm";
  $("chkStampLegal").checked = currentPageSize === "legal" || !stampEnabled; $("stampModal").classList.add("open");
};
$("stampPresetSelect").onchange = e => { if (e.target.value !== "custom") { const v = parseInt(e.target.value, 10); $("stampHeightRange").value = v; $("stampHeightInput").value = v; $("stampRangeLabel").textContent = v + " mm"; } };
$("stampHeightRange").oninput = e => { $("stampHeightInput").value = e.target.value; $("stampRangeLabel").textContent = e.target.value + " mm"; $("stampPresetSelect").value = "custom"; };
$("stampHeightInput").oninput = e => { const v = parseInt(e.target.value, 10) || 95; $("stampHeightRange").value = Math.min(150, Math.max(40, v)); $("stampRangeLabel").textContent = v + " mm"; $("stampPresetSelect").value = "custom"; };
$("btnCloseStamp").onclick = $("btnCancelStamp").onclick = () => $("stampModal").classList.remove("open");
$("btnApplyStamp").onclick = () => {
  stampEnabled = $("chkStampMode").checked; stampHeightMm = Math.max(20, Math.min(170, parseInt($("stampHeightInput").value, 10) || 95));
  if (stampEnabled && $("chkStampLegal").checked) { currentPageSize = "legal"; currentOrientation = "portrait"; if (currentMargins.top > 15) currentMargins.top = 10; }
  applyPageSetup(); $("stampModal").classList.remove("open");
};

let modalUnit = "mm";
const fromMm = (mm, u) => u === "in" ? +(mm / 25.4).toFixed(2) : (u === "cm" ? +(mm / 10).toFixed(2) : +mm.toFixed(1));
const toMm = (v, u) => { const n = parseFloat(v) || 0; return u === "in" ? n * 25.4 : (u === "cm" ? n * 10 : n); };
function fillMInputs(t, b, l, r, g) { $("marginTop").value = fromMm(t, modalUnit); $("marginBottom").value = fromMm(b, modalUnit); $("marginLeft").value = fromMm(l, modalUnit); $("marginRight").value = fromMm(r, modalUnit); $("marginGutter").value = fromMm(g, modalUnit); }
$("marginUnitSelect").onchange = () => {
  const t = toMm($("marginTop").value, modalUnit), b = toMm($("marginBottom").value, modalUnit), l = toMm($("marginLeft").value, modalUnit), r = toMm($("marginRight").value, modalUnit), g = toMm($("marginGutter").value, modalUnit);
  modalUnit = $("marginUnitSelect").value; fillMInputs(t, b, l, r, g);
};
$("modalPageSize").onchange = e => { $("customPaperRow").style.display = e.target.value === "custom" ? "grid" : "none"; };
$("btnPageSetup").onclick = () => {
  modalUnit = $("marginUnitSelect").value; $("modalPageSize").value = currentPageSize;
  $("customPaperRow").style.display = currentPageSize === "custom" ? "grid" : "none";
  $("customPageW").value = customPageW; $("customPageH").value = customPageH; $("modalOrientation").value = currentOrientation;
  fillMInputs(currentMargins.top, currentMargins.bottom, currentMargins.left, currentMargins.right, currentGutter);
  $("modalMarginPreset").value = "custom"; $("modalShowGuides").checked = showGuides; $("modalShowPageNum").checked = showPageNum;
  $("modalPageColor").value = $("pageColor").value; $("modalPageBorder").value = currentBorder; $("pageSetupModal").classList.add("open");
};
$("modalMarginPreset").onchange = e => {
  const p = e.target.value;
  if (p === "normal") fillMInputs(25.4, 25.4, 25.4, 25.4, 0);
  else if (p === "narrow") fillMInputs(12.7, 12.7, 12.7, 12.7, 0);
  else if (p === "moderate") fillMInputs(25.4, 25.4, 19.05, 19.05, 0);
  else if (p === "wide") fillMInputs(25.4, 25.4, 50.8, 50.8, 0);
  else if (p === "legal") fillMInputs(25.4, 25.4, 38.1, 19.05, 0);
};
["marginTop", "marginBottom", "marginLeft", "marginRight", "marginGutter"].forEach(id => $(id).oninput = () => $("modalMarginPreset").value = "custom");
document.querySelectorAll(".swatch").forEach(b => b.onclick = () => $("modalPageColor").value = b.dataset.color);
$("btnCloseModal").onclick = $("btnCancelSetup").onclick = () => $("pageSetupModal").classList.remove("open");
$("btnApplySetup").onclick = () => {
  currentPageSize = $("modalPageSize").value;
  customPageW = Math.max(80, Math.min(500, parseFloat($("customPageW").value) || 210));
  customPageH = Math.max(80, Math.min(600, parseFloat($("customPageH").value) || 297));
  currentOrientation = $("modalOrientation").value;
  currentMargins = { top: Math.max(0, toMm($("marginTop").value, modalUnit)), bottom: Math.max(0, toMm($("marginBottom").value, modalUnit)), left: Math.max(0, toMm($("marginLeft").value, modalUnit)), right: Math.max(0, toMm($("marginRight").value, modalUnit)) };
  currentGutter = Math.max(0, toMm($("marginGutter").value, modalUnit));
  showGuides = $("modalShowGuides").checked; showPageNum = $("modalShowPageNum").checked; currentBorder = $("modalPageBorder").value;
  pageFrame.style.backgroundColor = $("modalPageColor").value; $("pageColor").value = $("modalPageColor").value;
  applyPageSetup(); $("pageSetupModal").classList.remove("open");
};

function applyParagraphSpacing() {
  pageFrame.style.lineHeight = currentLineSpacing; page.style.lineHeight = currentLineSpacing;
  pageFrame.style.setProperty("--p-before", currentParaBefore + "pt");
  pageFrame.style.setProperty("--p-after", currentParaAfter + "pt");
  pageFrame.style.setProperty("--p-indent", currentFirstIndent + "mm");
}
$("btnSpacingModal").onclick = () => { $("spLineHeight").value = currentLineSpacing; $("spBefore").value = currentParaBefore; $("spAfter").value = currentParaAfter; $("spIndent").value = String(currentFirstIndent); $("spacingModal").classList.add("open"); };
$("btnCloseSpacing").onclick = $("btnCancelSpacing").onclick = () => $("spacingModal").classList.remove("open");
$("btnApplySpacing").onclick = () => {
  currentLineSpacing = $("spLineHeight").value; currentParaBefore = Math.max(0, parseFloat($("spBefore").value) || 0);
  currentParaAfter = Math.max(0, parseFloat($("spAfter").value) || 0); currentFirstIndent = parseFloat($("spIndent").value) || 0;
  page.querySelectorAll("p,h1,h2,h3,li").forEach(el => el.style.lineHeight = currentLineSpacing);
  applyParagraphSpacing(); pushHistoryNow(); saveDoc(); $("spacingModal").classList.remove("open");
};

$("btnListMenu").onclick = () => { captureCursor(); $("listModal").classList.add("open"); };
$("btnCloseListModal").onclick = () => $("listModal").classList.remove("open");

function isCaretAtStartOfLi(li, range) {
  if (!li || !range || !range.collapsed) return false;
  const txt = li.textContent.replace(/\u200B|\u00A0/g, "").trim();
  if (!txt && !li.querySelector("img,svg,input")) return true;
  const preRange = document.createRange();
  preRange.setStart(li, 0);
  try { preRange.setEnd(range.startContainer, range.startOffset); } catch (e) { return false; }
  const beforeTxt = preRange.toString().replace(/\u200B/g, "");
  if (beforeTxt.length > 0) return false;
  const frag = preRange.cloneContents();
  return !frag.querySelector("img,svg,input");
}

function exitListItemToParagraph(li) {
  const list = li?.closest("ol,ul");
  if (!list || !page.contains(list)) return false;

  const p = document.createElement("p");
  const cleanHtml = li.innerHTML.replace(/<br\s*\/?>/gi, "").replace(/\u200B/g, "").trim();
  p.innerHTML = cleanHtml ? li.innerHTML : "<br>";

  const afterItems = [];
  let sib = li.nextElementSibling;
  while (sib) {
    afterItems.push(sib);
    sib = sib.nextElementSibling;
  }
  li.remove();

  if (afterItems.length > 0) {
    const tailList = list.cloneNode(false);
    afterItems.forEach(item => tailList.appendChild(item));
    list.after(p);
    p.after(tailList);
  } else {
    list.after(p);
  }
  if (!list.querySelector("li")) list.remove();

  const sel = window.getSelection();
  if (sel) {
    const r = document.createRange();
    r.setStart(p, 0);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    savedRange = r.cloneRange();
  }
  pushHistoryNow();
  updateStats();
  saveDoc();
  return true;
}

function applyListStyle(kind, styleName) {
  $("listModal").classList.remove("open"); (lastActiveEditor || page).focus();
  const s = window.getSelection(); if (savedRange) { s.removeAllRanges(); s.addRange(savedRange); }
  if (kind === "none") {
    const el = s.anchorNode ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement) : null;
    const li = el ? el.closest("li") : null;
    if (li && !li.closest(".doc-checklist")) {
      exitListItemToParagraph(li);
      return;
    }
    if (el && el.closest("ol")) document.execCommand("insertOrderedList", false, null);
    else if (el && el.closest("ul")) document.execCommand("insertUnorderedList", false, null);
    pushHistoryNow(); return void saveDoc();
  }
  const el0 = s.anchorNode ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement) : null;
  const ex = el0 ? el0.closest("ol,ul") : null;
  if (kind === "ol" && (!ex || ex.tagName !== "OL")) document.execCommand("insertOrderedList", false, null);
  else if (kind === "ul" && (!ex || ex.tagName !== "UL")) document.execCommand("insertUnorderedList", false, null);
  const s2 = window.getSelection();
  if (s2.rangeCount) {
    const el = s2.anchorNode.nodeType === 1 ? s2.anchorNode : s2.anchorNode.parentElement;
    const tl = el ? el.closest(kind) : null;
    if (tl) { tl.classList.remove("doc-checklist"); tl.style.listStyleType = styleName; tl.dataset.listType = styleName; }
  }
  pushHistoryNow(); saveDoc();
}
$("numStyleGrid").onclick = $("bulletStyleGrid").onclick = e => { const b = e.target.closest(".list-opt"); if (b) applyListStyle(b.dataset.kind, b.dataset.style); };
$("btnChangeCase").onclick = () => {
  const s = window.getSelection(); if (!s.rangeCount || s.isCollapsed) return alert("আগে লেখা সিলেক্ট করুন!");
  const t = s.toString();
  document.execCommand("insertText", false, t === t.toUpperCase() ? t.toLowerCase() : (t === t.toLowerCase() ? t.replace(/\b\w/g, c => c.toUpperCase()) : t.toUpperCase()));
  pushHistoryNow(); saveDoc();
};
// ৮. 🖼️ ছবি ও 🔷 শেপ টেনে ছোট-বড় করা + স্টুডিও + OCR
function clearImgSelection() {
  selectedImg = null; selectedImgBox = null; imgToolbar.classList.remove("show");
  if (!selectedShapeBox) imgResizeOverlay.classList.remove("show");
}
function clearShapeSelection() {
  selectedShapeBox = null; shapeToolbar.classList.remove("show");
  if (!selectedImgBox) imgResizeOverlay.classList.remove("show");
}
function syncResizeOverlayPosition() {
  const target = selectedShapeBox || selectedImgBox;
  if (!target || !pageFrame.contains(target)) return void imgResizeOverlay.classList.remove("show");
  const fr = pageFrame.getBoundingClientRect(), ir = target.getBoundingClientRect();
  imgResizeOverlay.style.left = ((ir.left - fr.left) / currentZoom) + "px";
  imgResizeOverlay.style.top = ((ir.top - fr.top) / currentZoom) + "px";
  imgResizeOverlay.style.width = (ir.width / currentZoom) + "px";
  imgResizeOverlay.style.height = (ir.height / currentZoom) + "px";
  imgResizeOverlay.classList.add("show");
}
function selectImgElement(imgEl) {
  clearShapeSelection(); clearLineSelection();
  selectedImg = imgEl; selectedImgBox = imgEl.closest(".doc-img-box") || imgEl;
  imgToolbar.classList.add("show"); syncResizeOverlayPosition();
}
function selectShapeElement(shapeBox) {
  clearImgSelection(); clearLineSelection();
  selectedShapeBox = shapeBox;
  $("shapeStrokePicker").value = shapeBox.dataset.stroke || "#0f172a";
  const fill = shapeBox.dataset.fill || "none";
  if (fill !== "none") $("shapeFillPicker").value = fill;
  shapeToolbar.classList.add("show");
  syncResizeOverlayPosition();
}

let isResizingBox = false, boxResizeStartX = 0, boxResizeStartY = 0, boxResizeStartW = 150, boxResizeStartH = 100;
function startBoxResize(cx, cy) {
  const target = selectedShapeBox || selectedImgBox;
  if (!target) return;
  isResizingBox = true;
  boxResizeStartX = cx; boxResizeStartY = cy;
  const rect = target.getBoundingClientRect();
  boxResizeStartW = rect.width / currentZoom;
  boxResizeStartH = rect.height / currentZoom;
}
function moveBoxResize(cx, cy) {
  if (!isResizingBox) return;
  const maxW = Math.max(60, page.clientWidth - 8);
  if (selectedShapeBox) {
    const nw = Math.round(Math.max(24, Math.min(maxW, boxResizeStartW + (cx - boxResizeStartX) / currentZoom)));
    const nh = Math.round(Math.max(20, Math.min(900, boxResizeStartH + (cy - boxResizeStartY) / currentZoom)));
    selectedShapeBox.style.width = nw + "px";
    selectedShapeBox.style.height = nh + "px";
  } else if (selectedImgBox) {
    const nw = Math.round(Math.max(40, Math.min(maxW, boxResizeStartW + (cx - boxResizeStartX) / currentZoom)));
    selectedImgBox.style.width = nw + "px";
  }
  syncResizeOverlayPosition();
}
function endBoxResize() {
  if (!isResizingBox) return;
  isResizingBox = false;
  pushHistoryNow();
  saveDoc();
}
imgResizeHandle.onmousedown = e => { e.preventDefault(); e.stopPropagation(); startBoxResize(e.clientX, e.clientY); };
window.addEventListener("mousemove", e => moveBoxResize(e.clientX, e.clientY));
window.addEventListener("mouseup", endBoxResize);
imgResizeHandle.addEventListener("touchstart", e => { if (e.touches.length === 1) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); startBoxResize(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
window.addEventListener("touchmove", e => { if (isResizingBox && e.touches.length >= 1) { if (e.cancelable) e.preventDefault(); moveBoxResize(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
window.addEventListener("touchend", endBoxResize);
window.addEventListener("touchcancel", endBoxResize);

imgToolbar.querySelectorAll("button[data-img-size]").forEach(b => b.onclick = () => { if (!selectedImgBox) return; selectedImgBox.style.width = b.dataset.imgSize; syncResizeOverlayPosition(); pushHistoryNow(); saveDoc(); });
imgToolbar.querySelectorAll("button[data-img-align]").forEach(b => b.onclick = () => {
  if (!selectedImgBox) return;
  const a = b.dataset.imgAlign, p = selectedImgBox.closest("p,div:not(.doc-img-box):not(.page-editor)");
  if (p && page.contains(p)) p.style.textAlign = a;
  else { selectedImgBox.style.display = "block"; selectedImgBox.style.marginLeft = a === "left" ? "0" : "auto"; selectedImgBox.style.marginRight = a === "right" ? "0" : "auto"; }
  syncResizeOverlayPosition(); pushHistoryNow(); saveDoc();
});
$("btnImgDelete").onclick = () => { if (selectedImgBox) { selectedImgBox.remove(); clearImgSelection(); pushHistoryNow(); saveDoc(); } };

// 🔷 শেপ ও সিম্বল (Shapes) তৈরি ও এডিট
function buildShapeSvg(type, stroke = "#0f172a", fill = "none") {
  const attrs = 'fill="' + fill + '" stroke="' + stroke + '" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"';
  let inner = "";
  switch (type) {
    case "circle": inner = '<circle cx="50" cy="50" r="44" ' + attrs + '/>'; break;
    case "oval": inner = '<ellipse cx="50" cy="50" rx="46" ry="34" ' + attrs + '/>'; break;
    case "triangle": inner = '<polygon points="50,6 94,92 6,92" ' + attrs + '/>'; break;
    case "right-triangle": inner = '<polygon points="8,8 8,92 92,92" ' + attrs + '/>'; break;
    case "rect": inner = '<rect x="5" y="10" width="90" height="80" ' + attrs + '/>'; break;
    case "square": inner = '<rect x="8" y="8" width="84" height="84" ' + attrs + '/>'; break;
    case "diamond": inner = '<polygon points="50,5 95,50 50,95 5,50" ' + attrs + '/>'; break;
    case "pentagon": inner = '<polygon points="50,5 95,38 78,92 22,92 5,38" ' + attrs + '/>'; break;
    case "hexagon": inner = '<polygon points="25,6 75,6 96,50 75,94 25,94 4,50" ' + attrs + '/>'; break;
    case "star": inner = '<polygon points="50,5 62,36 95,38 69,59 78,92 50,73 22,92 31,59 5,38 38,36" ' + attrs + '/>'; break;
    case "arrow-right": inner = '<polygon points="5,35 58,35 58,14 95,50 58,86 58,65 5,65" ' + attrs + '/>'; break;
    case "arrow-left": inner = '<polygon points="95,35 42,35 42,14 5,50 42,86 42,65 95,65" ' + attrs + '/>'; break;
    case "arrow-both": inner = '<polygon points="5,50 28,18 28,35 72,35 72,18 95,50 72,82 72,65 28,65 28,82" ' + attrs + '/>'; break;
    case "heart": inner = '<path d="M50 88 C50 88 8 60 8 33 C8 18 20 8 33 8 C41 8 47 13 50 19 C53 13 59 8 67 8 C80 8 92 18 92 33 C92 60 50 88 50 88 Z" ' + attrs + '/>'; break;
    case "check-badge": inner = '<circle cx="50" cy="50" r="44" ' + attrs + '/><polyline points="28,52 44,68 74,32" fill="none" stroke="' + stroke + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'; break;
    case "line": inner = '<line x1="4" y1="50" x2="96" y2="50" stroke="' + stroke + '" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'; break;
    default: inner = '<rect x="8" y="8" width="84" height="84" ' + attrs + '/>';
  }
  return '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + inner + '</svg>';
}

function insertShapeIntoDoc(shapeType) {
  const stroke = $("shapePresetStroke").value || "#0f172a";
  const fill = $("chkShapeTransparent").checked ? "none" : ($("shapePresetFill").value || "#dbeafe");
  let w = 90, h = 90;
  if (shapeType === "rect" || shapeType === "oval" || shapeType.startsWith("arrow-")) { w = 130; h = 76; }
  else if (shapeType === "line") { w = 160; h = 28; }

  const wrap = document.createElement("div");
  wrap.className = "doc-shape-wrap";
  wrap.setAttribute("contenteditable", "false");
  const box = document.createElement("span");
  box.className = "doc-shape-box";
  box.setAttribute("contenteditable", "false");
  box.dataset.shape = shapeType;
  box.dataset.stroke = stroke;
  box.dataset.fill = fill;
  box.style.width = w + "px";
  box.style.height = h + "px";
  box.innerHTML = buildShapeSvg(shapeType, stroke, fill);
  wrap.appendChild(box);

  const nextP = document.createElement("p");
  nextP.innerHTML = "<br>";

  page.focus();
  const sel = window.getSelection();
  let ref = null;
  if (savedRange && page.contains(savedRange.commonAncestorContainer)) {
    const st = savedRange.startContainer.nodeType === 1 ? savedRange.startContainer : savedRange.startContainer.parentElement;
    ref = st?.closest("p,h1,h2,h3,ul,ol,table,.doc-line-row,.doc-shape-wrap,.callout-box");
  } else if (sel.rangeCount && page.contains(sel.anchorNode)) {
    const st = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    ref = st?.closest("p,h1,h2,h3,ul,ol,table,.doc-line-row,.doc-shape-wrap,.callout-box");
  }
  if (ref && ref !== page && page.contains(ref)) { ref.after(wrap); wrap.after(nextP); }
  else { page.appendChild(wrap); page.appendChild(nextP); }

  const r = document.createRange();
  r.setStart(nextP, 0);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
  savedRange = r.cloneRange();

  selectShapeElement(box);
  pushHistoryNow();
  saveDoc();
}

$("shapePresetFill").oninput = () => { $("chkShapeTransparent").checked = false; };
$("shapeGrid").onclick = e => {
  const btn = e.target.closest(".shape-opt");
  if (!btn) return;
  closeInsertModal();
  insertShapeIntoDoc(btn.dataset.shape);
};

function resizeSelectedShape(delta) {
  if (!selectedShapeBox) return;
  const rect = selectedShapeBox.getBoundingClientRect();
  const curW = rect.width / currentZoom, curH = rect.height / currentZoom;
  const maxW = Math.max(60, page.clientWidth - 8);
  const ratio = curH / Math.max(1, curW);
  const nw = Math.round(Math.max(24, Math.min(maxW, curW + delta)));
  const nh = Math.round(Math.max(20, nw * ratio));
  selectedShapeBox.style.width = nw + "px";
  selectedShapeBox.style.height = nh + "px";
  syncResizeOverlayPosition();
  pushHistoryNow(); saveDoc();
}
function recolorSelectedShape(newStroke, newFill) {
  if (!selectedShapeBox) return;
  const s = newStroke ?? (selectedShapeBox.dataset.stroke || "#0f172a");
  const f = newFill ?? (selectedShapeBox.dataset.fill || "none");
  selectedShapeBox.dataset.stroke = s;
  selectedShapeBox.dataset.fill = f;
  selectedShapeBox.innerHTML = buildShapeSvg(selectedShapeBox.dataset.shape || "rect", s, f);
  pushHistoryNow(); saveDoc();
}

$("btnShapeSmaller").onclick = () => resizeSelectedShape(-16);
$("btnShapeBigger").onclick = () => resizeSelectedShape(16);
$("shapeStrokePicker").oninput = e => recolorSelectedShape(e.target.value, undefined);
$("shapeFillPicker").oninput = e => recolorSelectedShape(undefined, e.target.value);
$("btnShapeNoFill").onclick = () => recolorSelectedShape(undefined, "none");
shapeToolbar.querySelectorAll("button[data-shape-align]").forEach(b => b.onclick = () => {
  if (!selectedShapeBox) return;
  const wrap = selectedShapeBox.closest(".doc-shape-wrap");
  if (wrap) wrap.style.textAlign = b.dataset.shapeAlign;
  syncResizeOverlayPosition(); pushHistoryNow(); saveDoc();
});
$("btnShapeDelete").onclick = () => {
  if (!selectedShapeBox) return;
  (selectedShapeBox.closest(".doc-shape-wrap") || selectedShapeBox).remove();
  clearShapeSelection(); pushHistoryNow(); saveDoc();
};

// ছবি এডিট স্টুডিও
const studioCanvas = $("imgStudioCanvas"), studioCtx = studioCanvas.getContext("2d");
let studioImgObj = null, studioRotate = 0, studioFlipH = false, studioInvert = false;

function renderStudioPreview() {
  if (!studioImgObj) return;
  $("lblBright").textContent = $("rngBright").value + "%"; $("lblContrast").textContent = $("rngContrast").value + "%";
  $("lblSaturate").textContent = $("rngSaturate").value + "%"; $("lblHue").textContent = $("rngHue").value + "°"; $("lblOpacity").textContent = $("rngOpacity").value + "%";
  const rot90 = Math.abs(studioRotate % 180) === 90, sc = Math.min(1, 640 / Math.max(studioImgObj.naturalWidth, studioImgObj.naturalHeight));
  const w = Math.round(studioImgObj.naturalWidth * sc), h = Math.round(studioImgObj.naturalHeight * sc);
  studioCanvas.width = rot90 ? h : w; studioCanvas.height = rot90 ? w : h;
  studioCtx.save(); studioCtx.clearRect(0, 0, studioCanvas.width, studioCanvas.height);
  studioCtx.globalAlpha = parseInt($("rngOpacity").value, 10) / 100;
  studioCtx.filter = "brightness(" + $("rngBright").value + "%) contrast(" + $("rngContrast").value + "%) saturate(" + $("rngSaturate").value + "%) hue-rotate(" + $("rngHue").value + "deg)" + (studioInvert ? " invert(100%)" : "");
  studioCtx.translate(studioCanvas.width / 2, studioCanvas.height / 2); studioCtx.rotate((studioRotate * Math.PI) / 180);
  if (studioFlipH) studioCtx.scale(-1, 1);
  studioCtx.drawImage(studioImgObj, -w / 2, -h / 2, w, h); studioCtx.restore();
}
function resetStudio() { $("rngBright").value = 100; $("rngContrast").value = 100; $("rngSaturate").value = 100; $("rngHue").value = 0; $("rngOpacity").value = 100; studioRotate = 0; studioFlipH = false; studioInvert = false; $("selImgFrame").value = "none"; renderStudioPreview(); }
$("btnImgStudio").onclick = () => {
  if (!selectedImg) return;
  if (!selectedImg.dataset.origSrc) selectedImg.dataset.origSrc = selectedImg.src;
  const im = new Image(); im.onload = () => { studioImgObj = im; resetStudio(); $("imgStudioModal").classList.add("open"); }; im.src = selectedImg.dataset.origSrc;
};
["rngBright", "rngContrast", "rngSaturate", "rngHue", "rngOpacity"].forEach(id => $(id).oninput = renderStudioPreview);
$("btnImgRotL").onclick = () => { studioRotate -= 90; renderStudioPreview(); };
$("btnImgRotR").onclick = () => { studioRotate += 90; renderStudioPreview(); };
$("btnImgFlipH").onclick = () => { studioFlipH = !studioFlipH; renderStudioPreview(); };
$("btnImgReset").onclick = resetStudio;
$("btnImgPresetClean").onclick = () => { $("rngBright").value = 120; $("rngContrast").value = 195; $("rngSaturate").value = 0; $("rngHue").value = 0; studioInvert = false; renderStudioPreview(); };
$("btnImgPresetBW").onclick = () => { $("rngBright").value = 100; $("rngContrast").value = 115; $("rngSaturate").value = 0; $("rngHue").value = 0; studioInvert = false; renderStudioPreview(); };
$("btnImgPresetSepia").onclick = () => { $("rngBright").value = 105; $("rngContrast").value = 110; $("rngSaturate").value = 60; $("rngHue").value = 30; studioInvert = false; renderStudioPreview(); };
$("btnImgPresetInvert").onclick = () => { studioInvert = !studioInvert; renderStudioPreview(); };
$("btnCloseImgStudio").onclick = $("btnCancelImgStudio").onclick = () => $("imgStudioModal").classList.remove("open");
$("btnApplyImgStudio").onclick = () => {
  if (!selectedImg || !studioImgObj) return;
  const rot90 = Math.abs(studioRotate % 180) === 90, sc = Math.min(1, 1400 / Math.max(studioImgObj.naturalWidth, studioImgObj.naturalHeight));
  const w = Math.round(studioImgObj.naturalWidth * sc), h = Math.round(studioImgObj.naturalHeight * sc), off = document.createElement("canvas");
  off.width = rot90 ? h : w; off.height = rot90 ? w : h;
  const ctx = off.getContext("2d"); ctx.globalAlpha = parseInt($("rngOpacity").value, 10) / 100;
  ctx.filter = "brightness(" + $("rngBright").value + "%) contrast(" + $("rngContrast").value + "%) saturate(" + $("rngSaturate").value + "%) hue-rotate(" + $("rngHue").value + "deg)" + (studioInvert ? " invert(100%)" : "");
  ctx.translate(off.width / 2, off.height / 2); ctx.rotate((studioRotate * Math.PI) / 180); if (studioFlipH) ctx.scale(-1, 1);
  ctx.drawImage(studioImgObj, -w / 2, -h / 2, w, h);
  selectedImg.src = off.toDataURL("image/png");
  const frm = $("selImgFrame").value;
  selectedImg.style.border = frm === "thin" ? "1.5px solid #111" : (frm === "blue" ? "3px solid #185abd" : "none");
  selectedImg.style.borderRadius = frm === "circle" ? "50%" : (frm === "shadow" ? "10px" : "0");
  selectedImg.style.boxShadow = frm === "shadow" ? "0 6px 18px rgba(0,0,0,0.3)" : "none";
  $("imgStudioModal").classList.remove("open"); setTimeout(syncResizeOverlayPosition, 60); pushHistoryNow(); saveDoc();
};

// ছবির ওপর লেখা
$("btnImgTextOverlay").onclick = () => {
  if (!selectedImg) return;
  const box = selectedImg.closest(".doc-img-box"), ex = box ? box.querySelector(".doc-img-overlay-text") : null;
  $("imgOverlayInput").value = ex ? ex.textContent : ""; $("imgTextModal").classList.add("open");
};
$("btnCloseImgText").onclick = () => $("imgTextModal").classList.remove("open");
$("btnApplyImgOverlay").onclick = () => {
  if (!selectedImg) return;
  const txt = $("imgOverlayInput").value.trim(); if (!txt) return alert("লেখা দিন!");
  let box = selectedImg.closest(".doc-img-box");
  if (!box) {
    box = document.createElement("div"); box.className = "doc-img-box"; box.setAttribute("contenteditable", "false");
    box.style.width = selectedImg.style.width || "65%";
    selectedImg.parentNode.insertBefore(box, selectedImg); box.appendChild(selectedImg); selectedImg.style.width = "100%";
  }
  let ov = box.querySelector(".doc-img-overlay-text");
  if (!ov) { ov = document.createElement("div"); box.appendChild(ov); }
  ov.className = "doc-img-overlay-text pos-" + $("imgOverlayPos").value;
  ov.textContent = txt; ov.style.color = $("imgOverlayColor").value;
  ov.style.fontSize = $("imgOverlaySize").value; ov.style.backgroundColor = $("imgOverlayBg").value;
  selectedImgBox = box; $("imgTextModal").classList.remove("open"); syncResizeOverlayPosition(); pushHistoryNow(); saveDoc();
};
$("btnRemoveImgOverlay").onclick = () => {
  const box = selectedImg ? selectedImg.closest(".doc-img-box") : null;
  if (box && box.querySelector(".doc-img-overlay-text")) box.querySelector(".doc-img-overlay-text").remove();
  $("imgTextModal").classList.remove("open"); pushHistoryNow(); saveDoc();
};
// উন্নত OCR
let ocrTargetImgSrc = null, ocrTargetElement = null;
function openOcrForImage(src, targetEl) {
  ocrTargetImgSrc = src; ocrTargetElement = targetEl;
  $("ocrResultBox").value = ""; $("ocrProgressWrap").style.display = "none"; $("ocrBarFill").style.width = "0%";
  $("ocrModal").classList.add("open");
}
$("btnImgOcr").onclick = () => { if (selectedImg) openOcrForImage(selectedImg.src, selectedImgBox || selectedImg); };
$("directOcrImgInput").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = ev => { $("insertModal").classList.remove("open"); openOcrForImage(ev.target.result, null); };
  r.readAsDataURL(f); e.target.value = "";
};
$("btnCloseOcr").onclick = () => $("ocrModal").classList.remove("open");

function preprocessOcr(src) {
  return new Promise(res => {
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => {
      const sc = im.naturalWidth < 1400 ? Math.min(2.5, 1400 / im.naturalWidth) : 1;
      const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * sc); cv.height = Math.round(im.naturalHeight * sc);
      const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.filter = "grayscale(100%) contrast(175%) brightness(112%)"; ctx.drawImage(im, 0, 0, cv.width, cv.height);
      res(cv.toDataURL("image/png"));
    };
    im.onerror = () => res(src); im.src = src;
  });
}

$("btnStartOcr").onclick = async () => {
  if (!ocrTargetImgSrc || typeof Tesseract === "undefined") return alert("OCR লাইব্রেরি লোড হয়নি। ইন্টারনেট চেক করুন।");
  $("ocrProgressWrap").style.display = "block"; $("ocrBarFill").style.width = "10%"; $("ocrStatusText").textContent = "ছবি পরিষ্কার হচ্ছে...";
  try {
    const imgData = $("chkOcrPreprocess").checked ? await preprocessOcr(ocrTargetImgSrc) : ocrTargetImgSrc;
    const worker = await Tesseract.createWorker($("ocrLangSelect").value, 1, {
      logger: m => { if (m.status) { const p = m.progress ? Math.round(m.progress * 100) : 15; $("ocrBarFill").style.width = p + "%"; $("ocrStatusText").textContent = "স্ক্যান চলছে (" + p + "%)..."; } }
    });
    const { data: { text } } = await worker.recognize(imgData);
    await worker.terminate();
    $("ocrBarFill").style.width = "100%"; $("ocrStatusText").textContent = "✅ লেখা তোলা শেষ!"; $("ocrResultBox").value = (text || "").trim();
  } catch (err) { $("ocrStatusText").textContent = "❌ এরর: " + err.message; }
};

const txtToPs = t => t.split(/\r?\n/).map(l => "<p>" + (l.trim() ? l.replace(/</g, "&lt;") : "<br>") + "</p>").join("");
$("btnOcrInsertBelow").onclick = () => {
  const t = $("ocrResultBox").value.trim(); if (!t) return alert("আগে স্ক্যান করুন!");
  $("ocrModal").classList.remove("open");
  if (ocrTargetElement && page.contains(ocrTargetElement)) {
    const tmp = document.createElement("div"); tmp.innerHTML = txtToPs(t);
    const blk = ocrTargetElement.closest("p,div:not(.page-editor)") || ocrTargetElement;
    Array.from(tmp.children).reverse().forEach(c => blk.after(c));
    clearImgSelection(); pushHistoryNow(); updateStats(); saveDoc();
  } else insertHtmlAtCursor(txtToPs(t));
};
$("btnOcrReplaceImg").onclick = () => {
  const t = $("ocrResultBox").value.trim(); if (!t) return alert("আগে স্ক্যান করুন!");
  $("ocrModal").classList.remove("open");
  if (ocrTargetElement && page.contains(ocrTargetElement)) {
    const tmp = document.createElement("div"); tmp.innerHTML = txtToPs(t);
    const blk = ocrTargetElement.closest("p") || ocrTargetElement, par = blk.parentNode;
    Array.from(tmp.children).forEach(c => par.insertBefore(c, blk));
    if (blk !== ocrTargetElement) ocrTargetElement.remove(); else blk.remove();
    if (blk.tagName === "P" && !blk.textContent.trim() && !blk.children.length) blk.remove();
    clearImgSelection(); pushHistoryNow(); updateStats(); saveDoc();
  } else insertHtmlAtCursor(txtToPs(t));
};

// ৯. টেবিল, দাগ, Find & Replace, আর্ট বোর্ড
for (let r = 1; r <= 6; r++) for (let c = 1; c <= 6; c++) {
  const cell = document.createElement("div"); cell.className = "vt-cell"; cell.dataset.r = r; cell.dataset.c = c;
  cell.onmouseenter = () => { $("gridDimLabel").textContent = r + " × " + c; $("visualTableGrid").querySelectorAll(".vt-cell").forEach(el => el.classList.toggle("active", +el.dataset.r <= r && +el.dataset.c <= c)); };
  cell.onclick = () => { insertTable(r, c); $("tableModal").classList.remove("open"); };
  $("visualTableGrid").appendChild(cell);
}
function insertTable(rows, cols) {
  let h = "<table><tbody>"; for (let r = 0; r < rows; r++) { h += "<tr>"; for (let c = 0; c < cols; c++) h += "<td>&nbsp;</td>"; h += "</tr>"; }
  insertHtmlAtCursor(h + "</tbody></table><p><br></p>");
}
$("btnQuickTable").onclick = () => { captureCursor(); $("gridDimLabel").textContent = "0 × 0"; $("visualTableGrid").querySelectorAll(".vt-cell").forEach(x => x.classList.remove("active")); $("tableModal").classList.add("open"); };
$("btnCloseTableModal").onclick = () => $("tableModal").classList.remove("open");
$("btnDoInsertTable").onclick = () => { $("tableModal").classList.remove("open"); insertTable(parseInt($("tblRows").value, 10) || 3, parseInt($("tblCols").value, 10) || 3); };

function clearLineSelection() { if (selectedLine) selectedLine.classList.remove("selected-line"); selectedLine = null; lineToolbar.classList.remove("show"); }
function selectLineElement(lw) { clearLineSelection(); clearImgSelection(); clearShapeSelection(); selectedLine = lw; selectedLine.classList.add("selected-line"); lineColorPicker.value = selectedLine.dataset.c || "#000000"; lineToolbar.classList.add("show"); }
function deleteLineElement(lw) { if (!lw) return; (lw.closest(".doc-line-row") || lw).remove(); clearLineSelection(); pushHistoryNow(); saveDoc(); }
function createAndInsertLine(w = "90px", t = "2", s = "solid", c = "#000000") {
  const row = document.createElement("div"); row.className = "doc-line-row"; row.setAttribute("contenteditable", "false");
  const wrap = document.createElement("div"); wrap.className = "doc-line-wrap"; wrap.dataset.w = w; wrap.dataset.t = t; wrap.dataset.s = s; wrap.dataset.c = c; wrap.style.width = w;
  const bar = document.createElement("div"); bar.className = "doc-line-bar"; bar.style.borderBottom = t + "px " + s + " " + c;
  const del = document.createElement("button"); del.type = "button"; del.className = "line-inline-del"; del.textContent = "×";
  wrap.appendChild(bar); wrap.appendChild(del); row.appendChild(wrap);
  const nextP = document.createElement("p"); nextP.innerHTML = "<br>";
  page.focus(); const sel = window.getSelection();
  let ref = null;
  if (savedRange && page.contains(savedRange.commonAncestorContainer)) ref = (savedRange.startContainer.nodeType === 1 ? savedRange.startContainer : savedRange.startContainer.parentElement).closest("p,h1,h2,h3,ul,ol,table,.doc-line-row,.doc-shape-wrap,.callout-box");
  else if (sel.rangeCount && page.contains(sel.anchorNode)) ref = (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement).closest("p,h1,h2,h3,ul,ol,table,.doc-line-row,.doc-shape-wrap,.callout-box");
  if (ref && ref !== page && page.contains(ref)) { ref.after(row); row.after(nextP); } else { page.appendChild(row); page.appendChild(nextP); }
  const r = document.createRange(); r.setStart(nextP, 0); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); savedRange = r.cloneRange();
  selectLineElement(wrap); pushHistoryNow(); saveDoc();
}
$("btnShortLine").onclick = () => { captureCursor(); createAndInsertLine("90px", "2", "solid", "#000000"); };
function updateLineStyle(nw, nt, ns, nc) {
  if (!selectedLine) return;
  const bar = selectedLine.querySelector(".doc-line-bar");
  const w = nw ?? (selectedLine.dataset.w || "90px"), t = nt ?? (selectedLine.dataset.t || "2"), s = ns ?? (selectedLine.dataset.s || "solid"), c = nc ?? (selectedLine.dataset.c || "#000000");
  selectedLine.dataset.w = w; selectedLine.dataset.t = t; selectedLine.dataset.s = s; selectedLine.dataset.c = c; selectedLine.style.width = w;
  if (bar) { bar.style.borderBottom = t + "px " + s + " " + c; bar.style.height = Math.max(2, Math.ceil(parseFloat(t) || 2)) + "px"; }
  pushHistoryNow(); saveDoc();
}
$("btnLineSmaller").onclick = () => { if (!selectedLine) return; const w = selectedLine.dataset.w || "90px"; updateLineStyle(w.endsWith("%") ? (Math.max(15, parseInt(w, 10) - 10) + "%") : (Math.max(30, (parseInt(w, 10) || 90) - 20) + "px")); };
$("btnLineBigger").onclick = () => { if (!selectedLine) return; const w = selectedLine.dataset.w || "90px"; if (w.endsWith("%")) updateLineStyle(Math.min(100, parseInt(w, 10) + 10) + "%"); else { const px = parseInt(w, 10) || 90; updateLineStyle(px >= 320 ? "100%" : ((px + 20) + "px")); } };
lineToolbar.querySelectorAll("button[data-line-w]").forEach(b => b.onclick = () => updateLineStyle(b.dataset.lineW));
lineToolbar.querySelectorAll("button[data-line-t]").forEach(b => b.onclick = () => updateLineStyle(undefined, b.dataset.lineT, b.dataset.lineS));
lineColorPicker.oninput = e => updateLineStyle(undefined, undefined, undefined, e.target.value);
lineToolbar.querySelectorAll("button[data-line-align]").forEach(b => b.onclick = () => { if (selectedLine && selectedLine.closest(".doc-line-row")) { selectedLine.closest(".doc-line-row").style.textAlign = b.dataset.lineAlign; pushHistoryNow(); saveDoc(); } });
$("btnLineDelete").onclick = () => deleteLineElement(selectedLine);

page.addEventListener("click", e => {
  const pbDel = e.target.closest(".pb-del");
  if (pbDel) {
    e.stopPropagation();
    const pb = pbDel.closest(".page-break");
    if (pb) { pb.remove(); pushHistoryNow(); updateStats(); saveDoc(); }
    return;
  }
  const idel = e.target.closest(".line-inline-del"); if (idel) { e.stopPropagation(); return void deleteLineElement(idel.closest(".doc-line-wrap")); }
  const lw = e.target.closest(".doc-line-wrap"); if (lw && page.contains(lw)) selectLineElement(lw); else clearLineSelection();
  const sb = e.target.closest(".doc-shape-box"); if (sb && page.contains(sb)) { e.stopPropagation(); return void selectShapeElement(sb); } else clearShapeSelection();
  const ib = e.target.closest(".doc-img-box");
  if (e.target.tagName === "IMG") selectImgElement(e.target); else if (ib && ib.querySelector("img")) selectImgElement(ib.querySelector("img")); else clearImgSelection();
  const cell = e.target.closest("td,th"); if (cell && page.contains(cell)) { selectedCell = cell; tableToolbar.classList.add("show"); } else { selectedCell = null; tableToolbar.classList.remove("show"); }
});

$("btnTblAddRow").onclick = () => { if (!selectedCell) return; const r = selectedCell.closest("tr"), nr = r.cloneNode(true); nr.querySelectorAll("td,th").forEach(t => t.innerHTML = "&nbsp;"); r.after(nr); pushHistoryNow(); saveDoc(); };
$("btnTblAddCol").onclick = () => { if (!selectedCell) return; const t = selectedCell.closest("table"), idx = selectedCell.cellIndex; t.querySelectorAll("tr").forEach(tr => tr.insertCell(idx + 1).innerHTML = "&nbsp;"); pushHistoryNow(); saveDoc(); };
$("btnTblDelRow").onclick = () => { if (!selectedCell) return; const r = selectedCell.closest("tr"), t = r.closest("table"); if (t.rows.length <= 1) t.remove(); else r.remove(); tableToolbar.classList.remove("show"); pushHistoryNow(); saveDoc(); };
$("btnTblDelCol").onclick = () => { if (!selectedCell) return; const t = selectedCell.closest("table"), idx = selectedCell.cellIndex; if (t.rows[0].cells.length <= 1) t.remove(); else t.querySelectorAll("tr").forEach(tr => tr.deleteCell(idx)); tableToolbar.classList.remove("show"); pushHistoryNow(); saveDoc(); };
$("btnTblDel").onclick = () => { if (selectedCell) { selectedCell.closest("table").remove(); selectedCell = null; tableToolbar.classList.remove("show"); pushHistoryNow(); saveDoc(); } };

// Find & Replace
function countMatches() {
  const q = $("findInput").value; if (!q) return void ($("findCountText").textContent = "");
  const m = (page.innerText || "").match(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $("findMatchCase").checked ? "g" : "gi"));
  $("findCountText").textContent = (m ? m.length : 0) + " টি পাওয়া গেছে";
}
function replaceInPage(all) {
  const q = $("findInput").value, r = $("replaceInput").value; if (!q) return;
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), ($("findMatchCase").checked ? "" : "i") + (all ? "g" : ""));
  const w = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, null), ns = []; while (w.nextNode()) ns.push(w.currentNode);
  let c = 0; for (const n of ns) if (rx.test(n.textContent)) { n.textContent = n.textContent.replace(rx, r); c++; if (!all) break; }
  if (c) { pushHistoryNow(); saveDoc(); updateStats(); } countMatches();
}
$("btnFindReplace").onclick = () => { $("findModal").classList.add("open"); $("findInput").focus(); countMatches(); };
$("btnCloseFind").onclick = () => $("findModal").classList.remove("open");
$("findInput").oninput = $("findMatchCase").onchange = countMatches;
$("btnReplaceOne").onclick = () => replaceInPage(false);
$("btnReplaceAll").onclick = () => replaceInPage(true);

// ইনসার্ট ও আর্ট
const closeInsertModal = () => $("insertModal").classList.remove("open");
$("btnInsertMenu").onclick = () => { captureCursor(); $("insertModal").classList.add("open"); };
$("btnCloseInsert").onclick = closeInsertModal;
$("btnInsShortLine").onclick = () => { closeInsertModal(); createAndInsertLine("90px", "2", "solid", "#000000"); };
$("btnInsMedLine").onclick = () => { closeInsertModal(); createAndInsertLine("50%", "2", "solid", "#000000"); };
$("btnInsHr").onclick = () => { closeInsertModal(); createAndInsertLine("100%", "2", "solid", "#000000"); };
$("btnInsDoubleLine").onclick = () => { closeInsertModal(); createAndInsertLine("100%", "4", "double", "#000000"); };

const sigCanvas = $("sigCanvas"), sigCtx = sigCanvas.getContext("2d");
let isDrawing = false, hasDrawn = false, startX = 0, startY = 0, snapshot = null;
function getSigPos(e) { const r = sigCanvas.getBoundingClientRect(), cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY; return { x: (cx - r.left) * (sigCanvas.width / r.width), y: (cy - r.top) * (sigCanvas.height / r.height) }; }
function drawArrow(ctx, x1, y1, x2, y2) {
  const h = 12, a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - h * Math.cos(a - Math.PI / 6), y2 - h * Math.sin(a - Math.PI / 6)); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - h * Math.cos(a + Math.PI / 6), y2 - h * Math.sin(a + Math.PI / 6)); ctx.stroke();
}
function startArt(e) {
  e.preventDefault(); isDrawing = true; hasDrawn = true; const p = getSigPos(e); startX = p.x; startY = p.y;
  sigCtx.lineWidth = parseInt($("artBrushSize").value, 10) || 4; sigCtx.lineCap = "round"; sigCtx.lineJoin = "round"; sigCtx.strokeStyle = $("artColor").value;
  if ($("artToolMode").value === "pen") { sigCtx.beginPath(); sigCtx.moveTo(p.x, p.y); } else snapshot = sigCtx.getImageData(0, 0, sigCanvas.width, sigCanvas.height);
}
function moveArt(e) {
  if (!isDrawing) return; e.preventDefault(); const p = getSigPos(e), m = $("artToolMode").value;
  if (m === "pen") { sigCtx.lineTo(p.x, p.y); sigCtx.stroke(); }
  else {
    sigCtx.putImageData(snapshot, 0, 0);
    if (m === "line") { sigCtx.beginPath(); sigCtx.moveTo(startX, startY); sigCtx.lineTo(p.x, p.y); sigCtx.stroke(); }
    else if (m === "rect") sigCtx.strokeRect(startX, startY, p.x - startX, p.y - startY);
    else if (m === "circle") { sigCtx.beginPath(); sigCtx.arc(startX, startY, Math.hypot(p.x - startX, p.y - startY), 0, Math.PI * 2); sigCtx.stroke(); }
    else if (m === "arrow") drawArrow(sigCtx, startX, startY, p.x, p.y);
  }
}
sigCanvas.onmousedown = startArt; sigCanvas.onmousemove = moveArt; window.addEventListener("mouseup", () => isDrawing = false);
sigCanvas.addEventListener("touchstart", startArt, { passive: false }); sigCanvas.addEventListener("touchmove", moveArt, { passive: false }); sigCanvas.addEventListener("touchend", () => isDrawing = false);
$("btnSigClear").onclick = () => { sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height); hasDrawn = false; };
$("btnSigInsert").onclick = () => { if (!hasDrawn) return alert("আগে আঁকুন!"); closeInsertModal(); insertHtmlAtCursor('<p><img src="' + sigCanvas.toDataURL("image/png") + '" style="width:200px;display:inline-block;"/></p>'); sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height); hasDrawn = false; };
$("insertImgInput").onchange = e => { const f = e.target.files[0]; if (!f) return; const w = $("insertImgWidth").value, r = new FileReader(); r.onload = ev => { closeInsertModal(); insertHtmlAtCursor('<p><img src="' + ev.target.result + '" style="width:' + w + ';display:inline-block;"/></p>'); }; r.readAsDataURL(f); e.target.value = ""; };
$("btnInsPageBreak").onclick = () => { closeInsertModal(); insertNewBlankPage(); };
$("btnInsBox").onclick = () => { closeInsertModal(); insertHtmlAtCursor('<div class="callout-box"><p>এখানে গুরুত্বপূর্ণ তথ্য লিখুন...</p></div><p><br></p>'); };
$("btnInsBnDate").onclick = () => { closeInsertModal(); insertHtmlAtCursor(new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" }) + " "); };
$("btnInsEnDate").onclick = () => { closeInsertModal(); insertHtmlAtCursor(new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }) + " "); };
$("btnInsLink").onclick = () => { const t = prompt("লিংকের লেখা:", "ওয়েবসাইট"); if (!t) return; const u = prompt("URL:", "https://"); if (u) { closeInsertModal(); insertHtmlAtCursor('<a href="' + u + '" target="_blank">' + t + '</a> '); } };
$("symbolGrid").onclick = e => { if (e.target.tagName === "BUTTON") { closeInsertModal(); insertHtmlAtCursor(e.target.textContent); } };

// ফরম্যাটিং, চেকলিস্ট, ভয়েস
$("headingStyle").onchange = e => {
  const v = e.target.value; (lastActiveEditor || page).focus();
  if (v === "title" || v === "subtitle") {
    document.execCommand("formatBlock", false, v === "title" ? "h1" : "p");
    const s = window.getSelection();
    if (s.anchorNode) { const blk = (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest(v === "title" ? "h1" : "p"); if (blk) blk.className = v === "title" ? "doc-title-block" : "doc-subtitle-block"; }
  } else document.execCommand("formatBlock", false, v);
  pushHistoryNow(); saveDoc();
};
$("btnChecklist").onclick = () => { captureCursor(); insertHtmlAtCursor('<ul class="doc-checklist"><li><input type="checkbox"/> <span>কাজ ১</span></li></ul><p><br></p>'); };
page.addEventListener("change", e => {
  if (e.target && e.target.type === "checkbox") {
    if (e.target.checked) e.target.setAttribute("checked", "checked"); else e.target.removeAttribute("checked");
    const li = e.target.closest("li"); if (li) li.classList.toggle("checked-item", e.target.checked); pushHistoryNow(); saveDoc();
  }
});

window.onNativeVoiceResult = t => { if (t) insertHtmlAtCursor(t + " "); };
$("btnVoice").onclick = () => {
  captureCursor(); const lang = avroEnabled ? "bn-BD" : "en-US";
  if (window.AndroidOffice && window.AndroidOffice.startVoiceTyping) return window.AndroidOffice.startVoiceTyping(lang);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return alert("Voice Typing সাপোর্ট নেই।");
  const rec = new SR(); rec.lang = lang; rec.interimResults = false; $("btnVoice").classList.add("listening"); $("btnVoice").textContent = "🎤 বলুন...";
  rec.onresult = ev => insertHtmlAtCursor(ev.results[0][0].transcript + " ");
  rec.onerror = rec.onend = () => { $("btnVoice").classList.remove("listening"); $("btnVoice").textContent = "🎤 ভয়েস"; };
  rec.start();
};

document.querySelectorAll(".tool-btn[data-cmd]").forEach(b => b.onclick = () => { (lastActiveEditor || page).focus(); document.execCommand(b.dataset.cmd, false, null); pushHistoryNow(); saveDoc(); });
$("fontFamily").onchange = e => { (lastActiveEditor || page).focus(); document.execCommand("fontName", false, e.target.value); pushHistoryNow(); saveDoc(); };
$("fontSize").onchange = e => { const pt = e.target.value, t = lastActiveEditor || page; t.focus(); document.execCommand("fontSize", false, "7"); t.querySelectorAll('font[size="7"]').forEach(el => { el.removeAttribute("size"); el.style.fontSize = pt + "pt"; }); pushHistoryNow(); saveDoc(); };
$("textColor").oninput = e => { multiColorMode = "off"; btnMultiColor.classList.remove("active"); btnMultiColor.textContent = "🌈 রঙিন"; (lastActiveEditor || page).focus(); document.execCommand("foreColor", false, e.target.value); pushHistoryNow(); saveDoc(); };
$("highlightColor").oninput = e => { (lastActiveEditor || page).focus(); document.execCommand("hiliteColor", false, e.target.value); pushHistoryNow(); saveDoc(); };
$("pageColor").oninput = e => { pageFrame.style.backgroundColor = e.target.value; saveDoc(); };

// ১০. অভ্র + মাল্টি-কালার + ব্যাকস্পেস লিস্ট/শেপ/দাগ ফিক্স
function toggleAvro() { avroEnabled = !avroEnabled; btnAvroToggle.classList.toggle("active", avroEnabled); avroStateText.textContent = avroEnabled ? "বাংলা" : "English"; if (!avroEnabled) avroPreview.style.display = "none"; }
btnAvroToggle.onclick = () => { toggleAvro(); (lastActiveEditor || page).focus(); };
function getTrailingLatinWord() {
  const s = window.getSelection(); if (!s.rangeCount || !s.isCollapsed) return null;
  const r = s.getRangeAt(0), n = r.startContainer; if (n.nodeType !== Node.TEXT_NODE) return null;
  const m = n.textContent.slice(0, r.startOffset).match(/([a-zA-Z0-9^\x60:.]+)$/);
  return m ? { node: n, offset: r.startOffset, word: m[1] } : null;
}
function replaceSliceMC(node, startPos, endPos, txt, perLetter) {
  const s = window.getSelection(), r = document.createRange(); r.setStart(node, startPos); r.setEnd(node, endPos);
  s.removeAllRanges(); s.addRange(r); document.execCommand("insertHTML", false, makeColoredHtml(txt, perLetter));
}
function convertCurrentWordWithDelimiter(delim = "") {
  const s = window.getSelection(); if (!s.rangeCount || !s.isCollapsed) return false;
  const r = s.getRangeAt(0), n = r.startContainer; if (n.nodeType !== Node.TEXT_NODE) return false;
  const m = n.textContent.slice(0, r.startOffset).match(new RegExp("([a-zA-Z0-9^:\x60]+)" + delim.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
  if (!m) return false;
  const raw = m[1], bn = window.AvroPhonetic.parse(raw), sp = r.startOffset - raw.length - delim.length, fd = delim === "." ? "।" : delim;
  if (multiColorMode !== "off") { replaceSliceMC(n, sp, r.startOffset, bn + fd, multiColorMode === "letter"); avroPreview.style.display = "none"; pushHistoryNow(); return true; }
  const pre = n.textContent.slice(0, sp); n.textContent = pre + bn + fd + n.textContent.slice(r.startOffset);
  const nr = document.createRange(); nr.setStart(n, pre.length + bn.length + fd.length); nr.collapse(true); s.removeAllRanges(); s.addRange(nr);
  avroPreview.style.display = "none"; pushHistoryNow(); return true;
}

function handleListBackspaceIfNeeded(e) {
  const s = window.getSelection();
  if (!s.rangeCount || !s.isCollapsed) return false;
  const r = s.getRangeAt(0);
  const startEl = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
  const li = startEl?.closest("li");
  if (li && page.contains(li) && !li.closest(".doc-checklist") && isCaretAtStartOfLi(li, r)) {
    e.preventDefault();
    exitListItemToParagraph(li);
    return true;
  }
  return false;
}

function attachAvroHandlers(ed) {
  ed.addEventListener("focus", () => lastActiveEditor = ed);

  if (ed === page) {
    ed.addEventListener("beforeinput", e => {
      if (e.inputType === "deleteContentBackward") {
        if (selectedLine) { e.preventDefault(); return void deleteLineElement(selectedLine); }
        if (selectedShapeBox) { e.preventDefault(); (selectedShapeBox.closest(".doc-shape-wrap") || selectedShapeBox).remove(); clearShapeSelection(); pushHistoryNow(); return void saveDoc(); }
        if (selectedImgBox) { e.preventDefault(); selectedImgBox.remove(); clearImgSelection(); pushHistoryNow(); return void saveDoc(); }
        if (handleListBackspaceIfNeeded(e)) return;
      }
    });
  }

  ed.addEventListener("input", e => {
    if (autoHideTools && !toolsCollapsed) { toolsCollapsed = true; syncRibbonCollapseUI(); }
    updateStats(); saveDoc(); scheduleHistoryPush();
    const d = e.data || "", trig = [" ", "\u00A0", ",", "!", "?", ";", ":", "-", ")", "("];
    if (!avroEnabled) {
      if (multiColorMode === "letter" && d.length === 1 && !/\s/.test(d)) {
        const s = window.getSelection(); if (s.rangeCount && s.isCollapsed) { const r = s.getRangeAt(0), n = r.startContainer; if (n.nodeType === 3 && r.startOffset >= 1) replaceSliceMC(n, r.startOffset - 1, r.startOffset, d, true); }
      } else if (multiColorMode === "word" && (trig.includes(d) || d === ".")) {
        const s = window.getSelection(); if (s.rangeCount && s.isCollapsed) { const r = s.getRangeAt(0), n = r.startContainer; if (n.nodeType === 3) { const m = n.textContent.slice(0, r.startOffset).match(new RegExp("([^\\s]+)" + d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$")); if (m) replaceSliceMC(n, r.startOffset - m[1].length - d.length, r.startOffset, m[1] + d, false); } }
      }
      return;
    }
    if (trig.includes(d)) return void convertCurrentWordWithDelimiter(d);
    if (d === ".") {
      const s = window.getSelection();
      if (s.rangeCount && s.getRangeAt(0).startContainer.nodeType === 3) {
        const n = s.getRangeAt(0).startContainer, pos = s.getRangeAt(0).startOffset;
        if (!n.textContent.slice(0, pos).endsWith(".\x60") && !convertCurrentWordWithDelimiter(".")) {
          n.textContent = n.textContent.slice(0, pos - 1) + "।" + n.textContent.slice(pos);
          const nr = document.createRange(); nr.setStart(n, pos); nr.collapse(true); s.removeAllRanges(); s.addRange(nr);
          pushHistoryNow();
        }
      }
      return;
    }
    const info = getTrailingLatinWord();
    if (info && /[a-zA-Z]/.test(info.word)) { avroPreview.textContent = info.word + " → " + window.AvroPhonetic.parse(info.word); avroPreview.style.display = "inline-block"; }
    else avroPreview.style.display = "none";
  });

  ed.addEventListener("keydown", e => {
    if ((e.key === "Backspace" || e.keyCode === 8 || e.key === "Delete") && ed === page) {
      if (selectedLine) { e.preventDefault(); return void deleteLineElement(selectedLine); }
      if (selectedShapeBox) { e.preventDefault(); (selectedShapeBox.closest(".doc-shape-wrap") || selectedShapeBox).remove(); clearShapeSelection(); pushHistoryNow(); return void saveDoc(); }
      if (selectedImgBox) { e.preventDefault(); selectedImgBox.remove(); clearImgSelection(); pushHistoryNow(); return void saveDoc(); }
      if (e.key === "Backspace" || e.keyCode === 8) {
        if (handleListBackspaceIfNeeded(e)) return;
        const s = window.getSelection();
        if (s.rangeCount && s.isCollapsed) {
          const r = s.getRangeAt(0), p = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement)?.closest("p");
          if (p && r.startOffset === 0 && !p.textContent.replace(/\u00A0/g, "").trim()) {
            const prev = p.previousElementSibling;
            if (prev?.classList.contains("doc-line-row") || prev?.classList.contains("doc-shape-wrap") || prev?.classList.contains("page-break")) {
              e.preventDefault(); prev.remove(); clearLineSelection(); clearShapeSelection(); pushHistoryNow(); updateStats(); return void saveDoc();
            }
          }
        }
      }
    }
    if (e.key === "Enter" && ed === page) {
      const s = window.getSelection();
      if (s.rangeCount && s.isCollapsed) {
        const el = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
        const li = el?.closest("li");
        if (li && !li.closest(".doc-checklist") && !li.textContent.replace(/\u200B|\u00A0/g, "").trim() && !li.querySelector("img,svg")) {
          e.preventDefault();
          exitListItemToParagraph(li);
          return;
        }
      }
    }
    if (e.key === "Tab" && ed === page) {
      const s = window.getSelection(), el = s.rangeCount ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement) : null;
      if (el && el.closest("li")) { e.preventDefault(); document.execCommand(e.shiftKey ? "outdent" : "indent", false, null); pushHistoryNow(); return void saveDoc(); }
    }
    if (avroEnabled && (e.key === "Enter" || e.key === "Tab")) {
      const info = getTrailingLatinWord(); if (info && /[a-zA-Z]/.test(info.word)) { convertCurrentWordWithDelimiter(""); if (e.key === "Tab") e.preventDefault(); }
    }
    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); performUndo(); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); performRedo(); }
      else if (k === "m") { e.preventDefault(); toggleAvro(); } else if (k === "s") { e.preventDefault(); saveDoc(); }
      else if (k === "p") { e.preventDefault(); triggerPrint(); } else if (k === "f") { e.preventDefault(); $("findModal").classList.add("open"); $("findInput").focus(); }
    }
  });
}
window.addEventListener("keydown", e => {
  if ((e.key === "Backspace" || e.key === "Delete") && document.activeElement === document.body) {
    if (selectedLine) { e.preventDefault(); deleteLineElement(selectedLine); }
    else if (selectedShapeBox) { e.preventDefault(); (selectedShapeBox.closest(".doc-shape-wrap") || selectedShapeBox).remove(); clearShapeSelection(); pushHistoryNow(); saveDoc(); }
    else if (selectedImgBox) { e.preventDefault(); selectedImgBox.remove(); clearImgSelection(); pushHistoryNow(); saveDoc(); }
  }
});
[page, leftMarginNote, pageHeaderEl, footerTextSpan].forEach(attachAvroHandlers);
avroPreview.onclick = () => { (lastActiveEditor || page).focus(); convertCurrentWordWithDelimiter(""); };

function updateStats() {
  const t = (page.innerText || "").trim(), w = t ? t.split(/\s+/).length : 0, d = getPaperDimMm();
  const manualBreaks = page.querySelectorAll(".page-break").length;
  const estPages = Math.max(1 + manualBreaks, Math.ceil((pageFrame.scrollHeight - 10) / (d.h * 3.779527559)));
  $("wordCount").textContent = "শব্দ: " + w + " | পেজ: " + estPages;
}

// ১১. PDF, Word (.docx) ও প্রিন্ট
const toBnDigits = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
function getListMarkerText(lt, idx) {
  if (lt === "bengali") return toBnDigits(idx) + ". ";
  if (lt === "bengali-paren") return toBnDigits(idx) + ") ";
  if (lt === "bengali-alpha") return ("কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ"[(idx - 1) % 32] || "ক") + ". ";
  return lt === "arrow-bullet" ? "➢ " : (lt === "check-bullet" ? "✓ " : "");
}

function svgElementToPngDataUrl(svgEl, wPx, hPx) {
  return new Promise(resolve => {
    try {
      const clone = svgEl.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", String(wPx));
      clone.setAttribute("height", String(hPx));
      const svgStr = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const im = new Image();
      im.onload = () => {
        const cv = document.createElement("canvas");
        cv.width = Math.max(20, Math.round(wPx * 2));
        cv.height = Math.max(20, Math.round(hPx * 2));
        const ctx = cv.getContext("2d");
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL("image/png"));
      };
      im.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      im.src = url;
    } catch (e) { resolve(null); }
  });
}

async function saveBlobFile(blob, fileName, mimeType, subFolder) {
  if (window.AndroidOffice && window.AndroidOffice.saveToDownloads) {
    const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onloadend = () => res((r.result || "").split(",")[1] || ""); r.onerror = rej; r.readAsDataURL(blob); });
    const st = window.AndroidOffice.saveToDownloads(b64, fileName, mimeType, subFolder);
    if (st !== "OK") alert("সেভ এরর: " + st);
    return;
  }
  addBrowserExportLog(subFolder, fileName, blob.size || 0);
  saveAs(blob, fileName);
}

function triggerPrint() {
  clearLineSelection(); clearImgSelection(); clearShapeSelection();
  if (window.AndroidOffice && window.AndroidOffice.printDocument) window.AndroidOffice.printDocument(docTitle.value.trim() || "EASY_WORD_EDITOR");
  else window.print();
}

async function exportPdfDoc() {
  clearLineSelection(); clearImgSelection(); clearShapeSelection();
  const fileName = (docTitle.value.trim() || "document") + ".pdf", isW = ($("pageColor").value || "#ffffff").toLowerCase() === "#ffffff";
  const pt = pageScaler.style.transform, pw = pageZoomBox.style.width, ph = pageZoomBox.style.height;
  pageScaler.style.transform = "none"; pageZoomBox.style.width = ""; pageZoomBox.style.height = "";
  pageFrame.classList.add("exporting-pdf"); if (showPageNum) footerPageNumSpan.textContent = "";
  if (isW) { rulerGrid.style.setProperty("--m-top", "0mm"); rulerGrid.style.setProperty("--m-bottom", "0mm"); }
  const dim = getPaperDimMm();
  try {
    const pdf = await html2pdf().set({
      margin: isW ? [currentMargins.top, 0, currentMargins.bottom, 0] : 0, filename: fileName,
      image: { type: "jpeg", quality: 0.98 }, html2canvas: { scale: 2, useCORS: true },
      pagebreak: { mode: ["css", "legacy"], avoid: ["p", "tr", "img", ".doc-img-box", ".doc-shape-wrap"], after: ".page-break" },
      jsPDF: { unit: "mm", format: [dim.w, dim.h], orientation: currentOrientation }
    }).from(pageFrame).toPdf().get("pdf");
    if (showPageNum) {
      const tot = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= tot; i++) { pdf.setPage(i); pdf.setFontSize(9); pdf.setTextColor(100); pdf.text("Page " + i + " of " + tot, pdf.internal.pageSize.getWidth() - 15, pdf.internal.pageSize.getHeight() - 8, { align: "right" }); }
    }
    await saveBlobFile(pdf.output("blob"), fileName, "application/pdf", "PDF");
  } finally {
    pageFrame.classList.remove("exporting-pdf"); rulerGrid.style.setProperty("--m-top", currentMargins.top + "mm"); rulerGrid.style.setProperty("--m-bottom", currentMargins.bottom + "mm");
    if (showPageNum) footerPageNumSpan.textContent = "Page 1"; pageScaler.style.transform = pt; pageZoomBox.style.width = pw; pageZoomBox.style.height = ph;
  }
}

async function exportWordDoc() {
  clearLineSelection(); clearImgSelection(); clearShapeSelection();
  const fileName = (docTitle.value.trim() || "document") + ".docx", bg = $("pageColor").value || "#ffffff", dim = getPaperDimMm(), effL = currentMargins.left + currentGutter;
  const hTxt = pageHeaderEl.innerHTML.trim(), fTxt = footerTextSpan.innerHTML.trim(), lTxt = leftMarginNote.innerText.trim() ? leftMarginNote.innerHTML : "";
  const tmp = document.createElement("div"); tmp.innerHTML = page.innerHTML;

  tmp.querySelectorAll(".page-break").forEach(pb => {
    pb.outerHTML = '<br clear="all" style="page-break-before:always;" />';
  });

  const shapeBoxes = Array.from(tmp.querySelectorAll(".doc-shape-box"));
  for (const sb of shapeBoxes) {
    const svg = sb.querySelector("svg");
    const w = parseInt(sb.style.width, 10) || 90;
    const h = parseInt(sb.style.height, 10) || 90;
    const wrap = sb.closest(".doc-shape-wrap");
    const align = wrap?.style.textAlign || "left";
    if (svg) {
      const png = await svgElementToPngDataUrl(svg, w, h);
      if (png) {
        const repl = '<p style="text-align:' + align + ';"><img src="' + png + '" style="width:' + w + 'px;height:' + h + 'px;"/></p>';
        if (wrap) wrap.outerHTML = repl; else sb.outerHTML = repl;
      }
    }
  }

  tmp.querySelectorAll(".doc-line-row").forEach(row => {
    const wEl = row.querySelector(".doc-line-wrap"), w = wEl?.dataset.w || "90px", c = wEl?.dataset.c || "#000", t = wEl?.dataset.t || "2", s = wEl?.dataset.s || "solid";
    row.outerHTML = w === "100%" ? ('<hr style="border:none;border-top:' + t + 'px ' + s + ' ' + c + ';"/>') : ('<p style="text-align:' + (row.style.textAlign || "left") + ';"><span style="color:' + c + ';text-decoration:underline;">' + "&nbsp;".repeat(w.endsWith("%") ? Math.round(parseInt(w, 10) * 0.7) : Math.max(8, Math.round((parseInt(w, 10) || 90) / 5))) + '</span></p>');
  });
  tmp.querySelectorAll(".doc-img-box").forEach(box => {
    const im = box.querySelector("img"), ov = box.querySelector(".doc-img-overlay-text");
    box.outerHTML = (im ? ('<p><img src="' + im.src + '" style="width:' + (box.style.width || "65%") + ';"/></p>') : "") + (ov && ov.textContent.trim() ? ('<p style="text-align:center;font-weight:bold;">' + ov.textContent + '</p>') : "");
  });
  tmp.querySelectorAll("ol,ul").forEach(list => {
    const lt = list.dataset.listType || list.style.listStyleType || "";
    if (["bengali", "bengali-paren", "bengali-alpha", "arrow-bullet", "check-bullet"].includes(lt)) {
      let out = ""; Array.from(list.children).forEach((li, i) => { if (li.tagName === "LI") out += '<p style="margin-left:18pt;"><b>' + getListMarkerText(lt, i + 1) + '</b>' + li.innerHTML + '</p>'; });
      list.outerHTML = out;
    }
  });
  const bodyContent = lTxt ? ('<table style="width:100%;border:none;border-collapse:collapse;"><tr><td style="width:24%;vertical-align:top;border:none;font-size:9.5pt;padding-right:10px;">' + lTxt + '</td><td style="width:76%;vertical-align:top;border:none;">' + tmp.innerHTML + '</td></tr></table>') : tmp.innerHTML;
  const stampPart = stampEnabled ? ('<div style="height:' + stampHeightMm + 'mm;">&nbsp;</div>') : "";
  const headPart = hTxt ? ('<p style="font-size:9.5pt;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;">' + hTxt + '</p>') : "";
  const footPart = fTxt ? ('<p style="font-size:9.5pt;color:#555;border-top:1px solid #ddd;padding-top:4px;">' + fTxt + '</p>') : "";
  const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>@page{size:' + dim.w + 'mm ' + dim.h + 'mm;margin:' + currentMargins.top + 'mm ' + currentMargins.right + 'mm ' + currentMargins.bottom + 'mm ' + effL + 'mm;}body{background-color:' + bg + ';font-family:\'Noto Sans Bengali\',\'Times New Roman\',serif;font-size:12pt;line-height:' + currentLineSpacing + ';}p{margin-top:' + currentParaBefore + 'pt;margin-bottom:' + currentParaAfter + 'pt;text-indent:' + currentFirstIndent + 'mm;padding:0;}table{border-collapse:collapse;width:100%;}td,th{border:1px solid #555;padding:5px;}</style></head><body bgcolor="' + bg + '">' + stampPart + headPart + bodyContent + footPart + '</body></html>';
  const blob = window.htmlDocx.asBlob(html, { orientation: currentOrientation, margins: { top: Math.round(currentMargins.top * 56.7), right: Math.round(currentMargins.right * 56.7), bottom: Math.round(currentMargins.bottom * 56.7), left: lTxt ? 720 : Math.round(effL * 56.7) } });
  await saveBlobFile(blob, fileName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Word");
}

$("btnPdf").onclick = exportPdfDoc;
$("btnPrint").onclick = triggerPrint;
$("btnDocx").onclick = exportWordDoc;
docTitle.oninput = saveDoc;

initDocsStore();
window.addEventListener("load", fitToScreen);
window.addEventListener("resize", () => { if (window.innerWidth !== lastWinWidth) { lastWinWidth = window.innerWidth; fitToScreen(); } });
