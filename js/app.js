/* ==========================================================================
   EASY WORD EDITOR - Main Application Controller
   Shared Namespace: window.EWE.app & window.EWE.ui
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    settings: Object.assign({}, EWE.storage ? EWE.storage.DEFAULT_SETTINGS : {}),
    autoSaveTimer: null,
    snapshotTimer: null,
    typingTimer: null,
    focusLevel: 0 // 0 = full UI, 1 = ribbon collapsed, 2 = full distraction-free
  };

  /* ========================================================================
     UI Helpers: Toasts & Reusable Modal System
     ======================================================================== */
  function showToast(msg, duration) {
    var box = global.document.getElementById('toastContainer');
    if (!box) return;
    var el = global.document.createElement('div');
    el.className = 'toast-item';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, duration || 2400);
  }

  function closeModal() {
    var backdrop = global.document.getElementById('modalBackdrop');
    if (backdrop) backdrop.hidden = true;
    var body = global.document.getElementById('modalBody');
    var footer = global.document.getElementById('modalFooter');
    if (body) body.innerHTML = '';
    if (footer) footer.innerHTML = '';
  }

  function openModal(opts) {
    var backdrop = global.document.getElementById('modalBackdrop');
    var titleEl = global.document.getElementById('modalTitle');
    var bodyEl = global.document.getElementById('modalBody');
    var footerEl = global.document.getElementById('modalFooter');
    if (!backdrop || !bodyEl || !footerEl) return;

    titleEl.textContent = (opts && opts.title) || 'Options';
    bodyEl.innerHTML = (opts && opts.html) || '';
    footerEl.innerHTML = '';

    var buttons = (opts && opts.buttons) || [{ label: 'Close', className: 'btn', onClick: closeModal }];
    buttons.forEach(function (b) {
      var btn = global.document.createElement('button');
      btn.type = 'button';
      btn.className = b.className || 'btn';
      btn.textContent = b.label;
      btn.addEventListener('click', function () {
        if (typeof b.onClick === 'function') b.onClick();
        else closeModal();
      });
      footerEl.appendChild(btn);
    });

    backdrop.hidden = false;
    if (opts && typeof opts.onMount === 'function') {
      opts.onMount(bodyEl, footerEl);
    }
  }

  EWE.ui = {
    showToast: showToast,
    openModal: openModal,
    closeModal: closeModal
  };

  /* ========================================================================
     View Routing & Theme Management
     ======================================================================== */
  function switchView(viewName) {
    var views = global.document.querySelectorAll('.app-view');
    views.forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + viewName);
    });
    global.document.body.setAttribute('data-view', viewName);

    if (viewName === 'dashboard') {
      refreshDashboard();
    } else if (viewName === 'files' && EWE.files) {
      EWE.files.refreshList();
    } else if (viewName === 'templates' && EWE.court) {
      EWE.court.renderTemplatesHub();
    } else if (viewName === 'paint-studio' && EWE.paint) {
      EWE.paint.onOpen();
    }
  }

  function applyTheme(themeName) {
    var theme = themeName || 'graphite';
    state.settings.theme = theme;
    global.document.body.setAttribute('data-theme', theme);
    global.document.querySelectorAll('.theme-swatch').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.setTheme === theme);
    });
  }

  /* ========================================================================
     2-Level Focus Mode & Auto-Hide Guides
     ======================================================================== */
  function setFocusLevel(level) {
    state.focusLevel = Math.max(0, Math.min(2, Number(level) || 0));
    global.document.body.setAttribute('data-focus', String(state.focusLevel));
    global.document.body.setAttribute('data-ribbon-collapsed', state.focusLevel >= 1 ? '1' : '0');

    var exitBtn = global.document.getElementById('focusExitBtn');
    var focusBtn = global.document.getElementById('btnFocusMode');
    var colBtn = global.document.getElementById('btnCollapseRibbon');

    if (exitBtn) exitBtn.hidden = state.focusLevel !== 2;
    if (focusBtn) focusBtn.classList.toggle('active', state.focusLevel === 2);
    if (colBtn) colBtn.textContent = state.focusLevel >= 1 ? '▾' : '▴';
  }

  function notifyTypingActivity() {
    if (state.settings.autoHideGuides) {
      global.document.body.classList.add('is-typing');
      clearTimeout(state.typingTimer);
      state.typingTimer = setTimeout(function () {
        global.document.body.classList.remove('is-typing');
      }, 1400);
    }
    if (state.settings.autoFocusTyping && state.focusLevel === 0) {
      setFocusLevel(1);
    }
  }

  /* ========================================================================
     Avro Phonetic Integration & Android Voice Typing
     ======================================================================== */
  function setAvroMode(enabled) {
    if (!EWE.avro) return;
    EWE.avro.setEnabled(!!enabled);
    EWE.avro.setAutoDigits(!!state.settings.avroDigits);
    var btn = global.document.getElementById('btnToggleAvro');
    var st = global.document.getElementById('statusImeMode');
    if (btn) {
      btn.textContent = enabled ? 'অভ্র: ON' : 'অভ্র: OFF';
      btn.classList.toggle('active', !!enabled);
    }
    if (st) st.textContent = enabled ? 'IME: Built-in অভ্র' : 'IME: System Keyboard';
  }

  function renderAvroPreview(info) {
    var bar = global.document.getElementById('avroPreviewBar');
    var romanEl = global.document.getElementById('avroPreviewRoman');
    var chipsEl = global.document.getElementById('avroSuggestionChips');
    if (!bar || !romanEl || !chipsEl) return;

    if (!info || !info.enabled || !info.roman) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    romanEl.textContent = info.roman;
    chipsEl.innerHTML = '';

    (info.suggestions || []).forEach(function (word, idx) {
      var chip = global.document.createElement('button');
      chip.type = 'button';
      chip.className = 'avro-chip' + (idx === info.selectedIndex ? ' selected' : '');
      chip.textContent = word;
      chip.addEventListener('click', function () {
        EWE.avro.selectSuggestion(idx);
        EWE.avro.commitBuffer(' ');
      });
      chipsEl.appendChild(chip);
    });
  }

  function startVoiceTyping() {
    openModal({
      title: '🎤 Voice Typing (বাংলা / English)',
      html: '<p class="muted-note">কোন ভাষায় বলবেন তা নির্বাচন করুন:</p>',
      buttons: [
        {
          label: 'বাংলা (bn-BD)',
          className: 'btn btn-primary',
          onClick: function () {
            closeModal();
            triggerNativeVoice('bn-BD');
          }
        },
        {
          label: 'English (en-US)',
          className: 'btn',
          onClick: function () {
            closeModal();
            triggerNativeVoice('en-US');
          }
        },
        { label: 'Cancel', className: 'btn', onClick: closeModal }
      ]
    });
  }

  function triggerNativeVoice(lang) {
    if (global.AndroidOffice && typeof global.AndroidOffice.startVoiceTyping === 'function') {
      global.AndroidOffice.startVoiceTyping(lang);
      return;
    }
    var SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('ভয়েস টাইপিং Android APK-তে বা সমর্থিত ব্রাউজারে কাজ করবে।');
      return;
    }
    var rec = new SpeechRec();
    rec.lang = lang;
    rec.interimResults = false;
    rec.onresult = function (ev) {
      var text = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
      if (text) global.onNativeVoiceResult(text);
    };
    rec.onerror = function () {
      showToast('ভয়েস শনাক্ত করা যায়নি।');
    };
    rec.start();
    showToast('বলুন (' + lang + ')...');
  }

  global.onNativeVoiceResult = function (text) {
    if (!text) return;
    EWE.doc.insertHtmlAtCaret(text + ' ');
    showToast('ভয়েস লেখা যুক্ত হয়েছে');
  };

  global.onNativeVoiceError = function (err) {
    showToast('Voice error: ' + (err || 'Unavailable'));
  };

  /* ========================================================================
     Document Lifecycle & 3-Tier Auto-Save
     ======================================================================== */
  function openDocumentInEditor(doc) {
    EWE.doc.loadDocument(doc);
    var titleInput = global.document.getElementById('docTitleInput');
    if (titleInput) titleInput.value = doc.title || 'Untitled Document';

    setSaveBadge(true);
    switchView('editor');
    EWE.pagination.renderDocument(false);
    updateUndoRedoButtons();
    if (EWE.layout && typeof EWE.layout.syncUiFromDoc === 'function') {
      EWE.layout.syncUiFromDoc();
    }
  }

  function createNewDocument(presetKey) {
    var preset = presetKey || state.settings.defaultPaper || 'a4';
    var doc = EWE.doc.createDefaultDocument({
      paper: preset,
      court: preset === 'court',
      defaultFont: state.settings.defaultFont
    });
    openDocumentInEditor(doc);
    EWE.storage.saveDocument(doc);
  }

  function setSaveBadge(saved) {
    var badge = global.document.getElementById('saveStatusBadge');
    if (!badge) return;
    badge.textContent = saved ? 'Saved' : 'Saving...';
    badge.classList.toggle('unsaved', !saved);
  }

  function updateUndoRedoButtons() {
    var u = global.document.getElementById('btnUndo');
    var r = global.document.getElementById('btnRedo');
    if (u) u.disabled = !EWE.doc.canUndo();
    if (r) r.disabled = !EWE.doc.canRedo();
  }

  function onDocumentChanged() {
    setSaveBadge(false);
    updateUndoRedoButtons();
    clearTimeout(state.autoSaveTimer);
    state.autoSaveTimer = setTimeout(function () {
      var doc = EWE.doc.getCurrent();
      EWE.doc.syncFromDom();
      EWE.storage.saveDocument(doc).then(function () {
        EWE.doc.clearDirty();
        setSaveBadge(true);
      });
    }, 800);
  }

  function saveNow() {
    var doc = EWE.doc.getCurrent();
    EWE.doc.syncFromDom();
    return EWE.storage.saveDocument(doc).then(function () {
      EWE.doc.clearDirty();
      setSaveBadge(true);
      showToast('ডকুমেন্ট সেভ হয়েছে');
    });
  }

  function refreshDashboard() {
    EWE.storage.listDocuments().then(function (docs) {
      var listEl = global.document.getElementById('recentDocsList');
      var resumeBtn = global.document.getElementById('btnResumeLast');
      if (resumeBtn) {
        resumeBtn.hidden = docs.length === 0;
        resumeBtn.onclick = function () {
          if (docs[0]) openDocumentInEditor(docs[0]);
        };
      }
      if (!listEl) return;
      if (docs.length === 0) {
        listEl.innerHTML = '<div class="empty-hint">এখনো কোনো ডকুমেন্ট তৈরি করা হয়নি। "New Document"-এ ট্যাপ করে শুরু করুন।</div>';
        return;
      }
      listEl.innerHTML = '';
      docs.slice(0, 6).forEach(function (d) {
        var row = global.document.createElement('div');
        row.className = 'doc-item-card';
        var info = global.document.createElement('div');
        info.className = 'doc-item-info';
        var t = global.document.createElement('div');
        t.className = 'doc-item-title';
        t.textContent = (d.locked ? '🔒 ' : '') + (d.title || 'Untitled');
        var m = global.document.createElement('div');
        m.className = 'doc-item-meta';
        m.textContent = (d.folder || 'Drafts') + ' • ' + new Date(d.updatedAt || Date.now()).toLocaleString();
        info.appendChild(t);
        info.appendChild(m);
        info.addEventListener('click', function () {
          openDocumentInEditor(d);
        });

        var act = global.document.createElement('div');
        act.className = 'doc-item-actions';
        var openBtn = global.document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'btn btn-sm';
        openBtn.textContent = 'Open';
        openBtn.addEventListener('click', function () {
          openDocumentInEditor(d);
        });
        act.appendChild(openBtn);

        row.appendChild(info);
        row.appendChild(act);
        listEl.appendChild(row);
      });
    });
  }

  /* ========================================================================
     Event Bindings & Keyboard Shortcuts
     ======================================================================== */
  function bindEvents() {
    var byId = function (id) { return global.document.getElementById(id); };

    // Dashboard Cards
    byId('cardNewDoc').addEventListener('click', function (e) {
      var tag = e.target.closest('[data-quick-new]');
      createNewDocument(tag ? tag.dataset.quickNew : state.settings.defaultPaper);
    });
    byId('cardMyDocs').addEventListener('click', function () { switchView('files'); });
    byId('btnViewAllDocs').addEventListener('click', function () { switchView('files'); });
    byId('cardTemplates').addEventListener('click', function () { switchView('templates'); });
    byId('cardOcr').addEventListener('click', function () { switchView('ocr'); });
    byId('cardPdfEdit').addEventListener('click', function () { switchView('pdf-editor'); });
    byId('cardPaint').addEventListener('click', function () { switchView('paint-studio'); });
    byId('cardSettings').addEventListener('click', function () { switchView('settings'); });

    global.document.querySelectorAll('.btn-nav-home').forEach(function (b) {
      b.addEventListener('click', function () { switchView('dashboard'); });
    });

    // Editor Topbar
    byId('btnBackHome').addEventListener('click', function () {
      saveNow().then(function () { switchView('dashboard'); });
    });
    byId('docTitleInput').addEventListener('input', function (e) {
      var doc = EWE.doc.getCurrent();
      doc.title = e.target.value || 'Untitled Document';
      onDocumentChanged();
    });
    byId('btnUndo').addEventListener('click', function () {
      if (EWE.doc.undo()) {
        EWE.pagination.renderDocument(false);
        updateUndoRedoButtons();
      }
    });
    byId('btnRedo').addEventListener('click', function () {
      if (EWE.doc.redo()) {
        EWE.pagination.renderDocument(false);
        updateUndoRedoButtons();
      }
    });
    byId('btnToggleDualView').addEventListener('click', function () {
      var next = EWE.pagination.getMode() === 'mobile' ? 'print' : 'mobile';
      EWE.pagination.setMode(next);
    });
    byId('btnViewMobile').addEventListener('click', function () { EWE.pagination.setMode('mobile'); });
    byId('btnViewPrint').addEventListener('click', function () { EWE.pagination.setMode('print'); });

    byId('btnToggleAvro').addEventListener('click', function () {
      setAvroMode(!EWE.avro.isEnabled());
    });
    byId('btnAvroCommit').addEventListener('click', function () {
      EWE.avro.commitBuffer(' ');
    });
    byId('btnVoiceType').addEventListener('click', startVoiceTyping);

    byId('btnCollapseRibbon').addEventListener('click', function () {
      setFocusLevel(state.focusLevel === 1 ? 0 : 1);
    });
    byId('btnFocusMode').addEventListener('click', function () {
      setFocusLevel(state.focusLevel === 2 ? 0 : 2);
    });
    byId('btnViewFocus').addEventListener('click', function () { setFocusLevel(2); });
    byId('focusExitBtn').addEventListener('click', function () { setFocusLevel(0); });

    // Ribbon Tabs
    global.document.querySelectorAll('.ribbon-tab').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        if (state.focusLevel === 1) setFocusLevel(0);
        var target = tabBtn.dataset.tab;
        global.document.querySelectorAll('.ribbon-tab').forEach(function (t) {
          t.classList.toggle('active', t === tabBtn);
        });
        global.document.querySelectorAll('.ribbon-panel').forEach(function (p) {
          p.classList.toggle('active', p.id === 'tab-' + target);
        });
      });
    });

    // View Tab Zoom & Toggles
    byId('btnZoomIn').addEventListener('click', function () {
      if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
      EWE.pagination.setZoom(EWE.pagination.getZoom() + 15);
    });
    byId('btnZoomOut').addEventListener('click', function () {
      if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
      EWE.pagination.setZoom(EWE.pagination.getZoom() - 15);
    });
    byId('btnZoomFit').addEventListener('click', function () {
      if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
      else EWE.pagination.fitZoom();
    });
    byId('btnToggleRuler').addEventListener('click', function () {
      state.settings.rulerVisible = !state.settings.rulerVisible;
      global.document.body.setAttribute('data-ruler', state.settings.rulerVisible ? '1' : '0');
      byId('btnToggleRuler').classList.toggle('active', state.settings.rulerVisible);
      EWE.storage.saveSettings(state.settings);
    });
    byId('btnToggleRulerUnit').addEventListener('click', function () {
      state.settings.rulerUnit = state.settings.rulerUnit === 'cm' ? 'in' : 'cm';
      byId('btnToggleRulerUnit').textContent = state.settings.rulerUnit === 'cm' ? 'cm / in' : 'in / cm';
      EWE.storage.saveSettings(state.settings);
      EWE.pagination.renderDocument(false);
    });
    byId('btnToggleGuides').addEventListener('click', function () {
      var cur = global.document.body.getAttribute('data-guides') !== '0';
      global.document.body.setAttribute('data-guides', cur ? '0' : '1');
      byId('btnToggleGuides').classList.toggle('active', !cur);
    });
    byId('btnTogglePanLock').addEventListener('click', function () {
      var vp = byId('editorViewport');
      EWE.pagination.setPanLock(!(vp && vp.classList.contains('pan-locked')));
    });

    // File Tab Core Buttons
    byId('btnFileNew').addEventListener('click', function () { createNewDocument(); });
    byId('btnFileSave').addEventListener('click', function () { saveNow(); });
    byId('btnSaveAsTemplate').addEventListener('click', function () {
      if (EWE.court) EWE.court.saveCurrentAsTemplate();
    });

    // Modal close
    byId('btnModalClose').addEventListener('click', closeModal);
    byId('modalBackdrop').addEventListener('click', function (e) {
      if (e.target === byId('modalBackdrop')) closeModal();
    });

    // Settings bindings
    global.document.querySelectorAll('.theme-swatch').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTheme(btn.dataset.setTheme);
        EWE.storage.saveSettings(state.settings);
      });
    });

    byId('setDefaultIme').addEventListener('change', function (e) {
      state.settings.defaultIme = e.target.value;
      setAvroMode(e.target.value === 'avro');
      EWE.storage.saveSettings(state.settings);
    });
    byId('setAvroDigits').addEventListener('change', function (e) {
      state.settings.avroDigits = e.target.checked;
      EWE.avro.setAutoDigits(e.target.checked);
      EWE.storage.saveSettings(state.settings);
    });
    byId('setAutoHideGuides').addEventListener('change', function (e) {
      state.settings.autoHideGuides = e.target.checked;
      EWE.storage.saveSettings(state.settings);
    });
    byId('setAutoFocusTyping').addEventListener('change', function (e) {
      state.settings.autoFocusTyping = e.target.checked;
      EWE.storage.saveSettings(state.settings);
    });
    byId('setDefaultFont').addEventListener('change', function (e) {
      state.settings.defaultFont = e.target.value;
      EWE.storage.saveSettings(state.settings);
    });
    byId('setDefaultPaper').addEventListener('change', function (e) {
      state.settings.defaultPaper = e.target.value;
      EWE.storage.saveSettings(state.settings);
    });

    byId('btnFullBackupExport').addEventListener('click', function () {
      EWE.storage.exportFullBackup().then(function (data) {
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        var fname = 'EasyWordBackup_' + new Date().toISOString().slice(0, 10) + '.json';
        return EWE.storage.saveExportFile(blob, fname, 'application/json', 'Backups');
      }).then(function (res) {
        showToast('ব্যাকআপ সেভ হয়েছে: ' + (res.path || 'Backups'));
      });
    });

    byId('btnFullBackupImport').addEventListener('click', function () {
      var inp = byId('hiddenJsonInput');
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(reader.result);
            EWE.storage.importFullBackup(parsed).then(function (count) {
              showToast(count + 'টি ডকুমেন্ট রিস্টোর হয়েছে');
              refreshDashboard();
            });
          } catch (err) {
            showToast('সঠিক JSON ব্যাকআপ ফাইল নয়');
          }
        };
        reader.readAsText(f);
        inp.value = '';
      };
      inp.click();
    });

    // Global OTG / Physical Keyboard Shortcuts
    global.document.addEventListener('keydown', function (e) {
      if (global.document.body.getAttribute('data-view') !== 'editor') return;
      if (!(e.ctrlKey || e.metaKey)) return;

      var k = e.key.toLowerCase();
      if (k === 's') {
        e.preventDefault();
        saveNow();
      } else if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (EWE.doc.undo()) EWE.pagination.renderDocument(false);
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        if (EWE.doc.redo()) EWE.pagination.renderDocument(false);
      } else if (e.key === ']' && EWE.formatting) {
        e.preventDefault();
        EWE.formatting.stepFontSize(1);
      } else if (e.key === '[' && EWE.formatting) {
        e.preventDefault();
        EWE.formatting.stepFontSize(-1);
      } else if (k === 'f' && EWE.pro) {
        e.preventDefault();
        EWE.pro.openFindReplaceModal();
      }
    });
  }

  function checkCrashRecovery() {
    var draft = EWE.storage.getCrashDraft();
    if (!draft || !draft.id || !draft.contentHtml) return;
    EWE.storage.getDocument(draft.id).then(function (stored) {
      if (!stored || (draft.updatedAt > (stored.updatedAt || 0) + 1500)) {
        openModal({
          title: '🔄 Crash Recovery পাওয়া গেছে',
          html: '<p>সর্বশেষ সম্পাদিত ডকুমেন্ট <b>"' + (draft.title || 'Untitled') + '"</b>-এর একটি আনসেভড কপি পাওয়া গেছে। উদ্ধার করতে চান?</p>',
          buttons: [
            {
              label: 'Recover করুন',
              className: 'btn btn-primary',
              onClick: function () {
                closeModal();
                var doc = EWE.doc.createDefaultDocument({ id: draft.id, title: draft.title, contentHtml: draft.contentHtml });
                if (draft.pageSetup) doc.pageSetup = draft.pageSetup;
                openDocumentInEditor(doc);
                EWE.storage.clearCrashDraft();
              }
            },
            {
              label: 'বাদ দিন',
              className: 'btn',
              onClick: function () {
                EWE.storage.clearCrashDraft();
                closeModal();
              }
            }
          ]
        });
      }
    });
  }

  function bootstrap() {
    EWE.storage.loadSettings().then(function (loaded) {
      state.settings = loaded;
      applyTheme(loaded.theme);
      global.document.body.setAttribute('data-ruler', loaded.rulerVisible ? '1' : '0');

      var byId = function (id) { return global.document.getElementById(id); };
      if (byId('setDefaultIme')) byId('setDefaultIme').value = loaded.defaultIme;
      if (byId('setAvroDigits')) byId('setAvroDigits').checked = !!loaded.avroDigits;
      if (byId('setAutoHideGuides')) byId('setAutoHideGuides').checked = !!loaded.autoHideGuides;
      if (byId('setAutoFocusTyping')) byId('setAutoFocusTyping').checked = !!loaded.autoFocusTyping;
      if (byId('setDefaultFont')) byId('setDefaultFont').value = loaded.defaultFont;
      if (byId('setDefaultPaper')) byId('setDefaultPaper').value = loaded.defaultPaper;

      if (EWE.avro) {
        EWE.avro.setPreviewListener(renderAvroPreview);
        setAvroMode(loaded.defaultIme === 'avro');
      }
      return EWE.storage.loadAllCustomFonts();
    }).then(function (customFonts) {
      if (customFonts && customFonts.length && EWE.formatting) {
        EWE.formatting.addCustomFontsToDropdown(customFonts);
      }
      EWE.pagination.init();
      bindEvents();

      // Initialize feature modules if loaded
      ['formatting', 'insertTools', 'layout', 'court', 'docx', 'pdf', 'ocr', 'files', 'pdfEditor', 'paint', 'pro'].forEach(function (mod) {
        if (EWE[mod] && typeof EWE[mod].init === 'function') {
          EWE[mod].init();
        }
      });

      refreshDashboard();
      checkCrashRecovery();

      // Periodic Tier-2 Snapshot every 25s when editing
      state.snapshotTimer = setInterval(function () {
        if (global.document.body.getAttribute('data-view') === 'editor' && EWE.doc.isDirty()) {
          EWE.doc.syncFromDom();
          EWE.storage.saveSnapshot(EWE.doc.getCurrent());
        }
      }, 25000);
    });
  }

  EWE.app = {
    getSettings: function () { return state.settings; },
    switchView: switchView,
    openDocumentInEditor: openDocumentInEditor,
    createNewDocument: createNewDocument,
    onDocumentChanged: onDocumentChanged,
    saveNow: saveNow,
    setFocusLevel: setFocusLevel,
    notifyTypingActivity: notifyTypingActivity,
    setAvroMode: setAvroMode,
    refreshDashboard: refreshDashboard,
    updateUndoRedoButtons: updateUndoRedoButtons
  };

  global.addEventListener('DOMContentLoaded', bootstrap);
})(window);
