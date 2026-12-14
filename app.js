const page = document.getElementById("page");
const pageScaler = document.getElementById("pageScaler");
const workspace = document.getElementById("workspace");
const docTitle = document.getElementById("docTitle");
const saveStatus = document.getElementById("saveStatus");
const avroPreview = document.getElementById("avroPreview");
const btnAvroToggle = document.getElementById("btnAvroToggle");
const avroStateText = document.getElementById("avroStateText");

let avroEnabled = true;
let currentZoom = 1;
let currentPageSize = "a4";
let currentOrientation = "portrait";
let currentMargin = "25.4";

document.execCommand("defaultParagraphSeparator", false, "p");

// ১. লোকাল স্টোরেজ থেকে পূর্বের লেখা লোড ও সেভ
function loadSavedDoc() {
  const saved = localStorage.getItem("banglaoffice_doc");
  if (!saved) return;
  try {
    const data = JSON.parse(saved);
    if (data.title) docTitle.value = data.title;
    if (data.html) page.innerHTML = data.html;
    if (data.pageColor) {
      page.style.backgroundColor = data.pageColor;
      document.getElementById("pageColor").value = data.pageColor;
    }
    if (data.pageSize) document.getElementById("pageSize").value = data.pageSize;
    if (data.orientation) document.getElementById("pageOrientation").value = data.orientation;
    if (data.margin) document.getElementById("pageMargin").value = data.margin;
  } catch (e) {}
}

function saveDoc() {
  const data = {
    title: docTitle.value,
    html: page.innerHTML,
    pageColor: document.getElementById("pageColor").value,
    pageSize: currentPageSize,
    orientation: currentOrientation,
    margin: currentMargin
  };
  localStorage.setItem("banglaoffice_doc", JSON.stringify(data));
  saveStatus.textContent = "সেভ হয়েছে";
  setTimeout(() => { saveStatus.textContent = "অটো-সেভড"; }, 1200);
}

// ২. পেজ সেটআপ (A4 / Legal, Portrait / Landscape, Margin)
function updatePageSetup() {
  currentPageSize = document.getElementById("pageSize").value;
  currentOrientation = document.getElementById("pageOrientation").value;
  currentMargin = document.getElementById("pageMargin").value;

  page.className = `page size-${currentPageSize} ${currentOrientation}`;
  page.style.padding = `${currentMargin}mm`;

  const sizeCss = currentPageSize === "legal" ? "215.9mm 355.6mm" : "A4";
  document.getElementById("dynamicPrintStyle").textContent = `
    @media print {
      @page {
        size: ${sizeCss} ${currentOrientation};
        margin: 0;
      }
    }
  `;

  const sizeLabel = currentPageSize === "legal" ? "Legal" : "A4";
  const orientLabel = currentOrientation === "portrait" ? "Portrait" : "Landscape";
  document.getElementById("pageInfo").textContent =
    `পেজ: ${sizeLabel} (${orientLabel}) | শর্টকাট: Ctrl+M (বাংলা/Eng), Ctrl+B, Ctrl+S`;

  saveDoc();
}

// ৩. জুম ও মোবাইলে ফিট করা
function applyZoom(zoom) {
  currentZoom = Math.max(0.3, Math.min(2.0, zoom));
  pageScaler.style.transform = `scale(${currentZoom})`;
  document.getElementById("zoomLabel").textContent = `${Math.round(currentZoom * 100)}%`;
}

function fitToScreen() {
  const availableW = workspace.clientWidth - 32;
  const pageW = page.offsetWidth;
  if (pageW > 0 && availableW < pageW) {
    applyZoom(availableW / pageW);
  } else {
    applyZoom(1);
  }
}

document.getElementById("btnZoomIn").onclick = () => applyZoom(currentZoom + 0.1);
document.getElementById("btnZoomOut").onclick = () => applyZoom(currentZoom - 0.1);
document.getElementById("btnZoomFit").onclick = fitToScreen;

// ৪. ফরম্যাটিং টুলবার বাটন
document.querySelectorAll(".tool-btn[data-cmd]").forEach(btn => {
  btn.addEventListener("click", () => {
    page.focus();
    document.execCommand(btn.dataset.cmd, false, null);
    saveDoc();
  });
});

document.getElementById("fontFamily").addEventListener("change", (e) => {
  page.focus();
  document.execCommand("fontName", false, e.target.value);
  saveDoc();
});

document.getElementById("fontSize").addEventListener("change", (e) => {
  const pt = e.target.value;
  page.focus();
  document.execCommand("fontSize", false, "7");
  page.querySelectorAll('font[size="7"]').forEach(el => {
    el.removeAttribute("size");
    el.style.fontSize = `${pt}pt`;
  });
  saveDoc();
});

document.getElementById("textColor").addEventListener("input", (e) => {
  page.focus();
  document.execCommand("foreColor", false, e.target.value);
  saveDoc();
});

document.getElementById("highlightColor").addEventListener("input", (e) => {
  page.focus();
  document.execCommand("hiliteColor", false, e.target.value);
  saveDoc();
});

document.getElementById("pageColor").addEventListener("input", (e) => {
  page.style.backgroundColor = e.target.value;
  saveDoc();
});

document.getElementById("btnTable").addEventListener("click", () => {
  const rows = parseInt(prompt("কতটি সারি (Rows)?", "3"), 10);
  const cols = parseInt(prompt("কতটি কলাম (Columns)?", "3"), 10);
  if (!rows || !cols || rows < 1 || cols < 1) return;

  let html = "<table><tbody>";
  for (let r = 0; r < rows; r++) {
    html += "<tr>";
    for (let c = 0; c < cols; c++) {
      html += "<td>&nbsp;</td>";
    }
    html += "</tr>";
  }
  html += "</tbody></table><p><br></p>";
  page.focus();
  document.execCommand("insertHTML", false, html);
  saveDoc();
});

document.getElementById("btnClear").addEventListener("click", () => {
  if (confirm("বর্তমান লেখা মুছে নতুন পেজ শুরু করতে চান?")) {
    page.innerHTML = "<p><br></p>";
    page.style.backgroundColor = "#ffffff";
    document.getElementById("pageColor").value = "#ffffff";
    docTitle.value = "নতুন ডকুমেন্ট";
    saveDoc();
    updateStats();
  }
});

// ৫. অভ্র ফোনেটিক টাইপিং ইঞ্জিন
function toggleAvro() {
  avroEnabled = !avroEnabled;
  btnAvroToggle.classList.toggle("active", avroEnabled);
  avroStateText.textContent = avroEnabled ? "বাংলা" : "English";
  if (!avroEnabled) avroPreview.style.display = "none";
}

btnAvroToggle.addEventListener("click", () => {
  toggleAvro();
  page.focus();
});

function getTrailingLatinWord() {
  const sel = window.getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) return null;

  const beforeCursor = node.textContent.slice(0, range.startOffset);
  const match = beforeCursor.match(/([a-zA-Z0-9^`:.]+)$/);
  if (!match) return null;
  return { node, offset: range.startOffset, word: match[1] };
}

function convertCurrentWordWithDelimiter(delimiter = "") {
  const sel = window.getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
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

  let finalDelim = delimiter;
  if (delimiter === ".") finalDelim = "।";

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

page.addEventListener("input", (e) => {
  updateStats();
  saveDoc();

  if (!avroEnabled) return;

  const data = e.data || "";
  const triggers = [" ", "\u00A0", ",", "!", "?", ";", ":", "-", ")", "("];

  if (triggers.includes(data)) {
    convertCurrentWordWithDelimiter(data);
    return;
  }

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
            r.setStart(node, pos);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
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
  } else {
    avroPreview.style.display = "none";
  }
});

page.addEventListener("keydown", (e) => {
  if (avroEnabled && (e.key === "Enter" || e.key === "Tab")) {
    const info = getTrailingLatinWord();
    if (info && /[a-zA-Z]/.test(info.word)) {
      convertCurrentWordWithDelimiter("");
      if (e.key === "Tab") e.preventDefault();
    }
  }

  if (e.ctrlKey || e.metaKey) {
    const key = e.key.toLowerCase();
    if (key === "m") {
      e.preventDefault();
      toggleAvro();
    } else if (key === "s") {
      e.preventDefault();
      saveDoc();
    } else if (key === "p") {
      e.preventDefault();
      triggerPrint();
    }
  }
});

avroPreview.addEventListener("click", () => {
  page.focus();
  convertCurrentWordWithDelimiter("");
});

// ৬. শব্দ ও অক্ষর গণনা
function updateStats() {
  const text = (page.innerText || "").trim();
  const words = text ? text.split(/\s+/).length : 0;
  const chars = text.length;
  document.getElementById("wordCount").textContent = `শব্দ: ${words} | অক্ষর: ${chars}`;
}

// ৭. ফাইল সেভ হেল্পার (Android APK + Browser দুই জায়গার জন্য)
async function saveBlobFile(blob, fileName, mimeType) {
  if (window.AndroidOffice && typeof window.AndroidOffice.saveToDownloads === "function") {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result || "";
        resolve(res.split(",")[1] || "");
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const status = window.AndroidOffice.saveToDownloads(base64, fileName, mimeType);
    if (status !== "OK") {
      alert("ফাইল সেভ করতে সমস্যা হয়েছে: " + status);
    }
    return;
  }
  saveAs(blob, fileName);
}

function triggerPrint() {
  if (window.AndroidOffice && typeof window.AndroidOffice.printDocument === "function") {
    const title = docTitle.value.trim() || "BanglaOffice_Document";
    window.AndroidOffice.printDocument(title);
  } else {
    window.print();
  }
}

// ৮. PDF এক্সপোর্ট
document.getElementById("btnPdf").addEventListener("click", async () => {
  const fileName = (docTitle.value.trim() || "document") + ".pdf";
  const prevTransform = pageScaler.style.transform;
  pageScaler.style.transform = "none";

  const format = currentPageSize === "legal" ? [215.9, 355.6] : "a4";
  const opt = {
    margin: 0,
    filename: fileName,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: "mm", format: format, orientation: currentOrientation }
  };

  try {
    const pdfBlob = await html2pdf().set(opt).from(page).outputPdf("blob");
    await saveBlobFile(pdfBlob, fileName, "application/pdf");
  } finally {
    pageScaler.style.transform = prevTransform;
  }
});

// প্রিন্ট / নেটিভ ভেক্টর PDF
document.getElementById("btnPrint").addEventListener("click", triggerPrint);

// ৯. Word (.docx) এক্সপোর্ট
document.getElementById("btnDocx").addEventListener("click", async () => {
  const fileName = (docTitle.value.trim() || "document") + ".docx";
  const bgColor = document.getElementById("pageColor").value || "#ffffff";
  const pageSizeCss = currentPageSize === "legal" ? "215.9mm 355.6mm" : "210mm 297mm";
  const marginTwips = Math.round(parseFloat(currentMargin) * 56.7);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <style>
          @page {
            size: ${pageSizeCss} ${currentOrientation};
            margin: ${currentMargin}mm;
          }
          body {
            background-color: ${bgColor};
            font-family: 'Noto Sans Bengali', 'Times New Roman', serif;
            font-size: 12pt;
            line-height: 1.6;
          }
          table { border-collapse: collapse; width: 100%; }
          td, th { border: 1px solid #555; padding: 6px; }
        </style>
      </head>
      <body bgcolor="${bgColor}">
        ${page.innerHTML}
      </body>
    </html>
  `;

  const converted = window.htmlDocx.asBlob(htmlContent, {
    orientation: currentOrientation,
    margins: {
      top: marginTwips,
      right: marginTwips,
      bottom: marginTwips,
      left: marginTwips
    }
  });

  await saveBlobFile(
    converted,
    fileName,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
});

["pageSize", "pageOrientation", "pageMargin"].forEach(id => {
  document.getElementById(id).addEventListener("change", updatePageSetup);
});
docTitle.addEventListener("input", saveDoc);

loadSavedDoc();
updatePageSetup();
updateStats();
window.addEventListener("load", fitToScreen);
window.addEventListener("resize", fitToScreen);
