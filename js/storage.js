/* ==========================================================================
   EASY WORD EDITOR - 3-Tier Storage, Crash Recovery, Custom Fonts & Backup
   Shared Namespace: window.EWE.storage
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var DB_NAME = 'EasyWordEditorDB';
  var DB_VERSION = 1;
  var dbInstance = null;

  var DEFAULT_SETTINGS = {
    theme: 'graphite',
    defaultIme: 'system', // 'system' | 'avro'
    avroDigits: true,
    autoHideGuides: true,
    autoFocusTyping: false,
    defaultFont: "'Kalpurush', 'Noto Sans Bengali', sans-serif",
    defaultPaper: 'a4',
    rulerVisible: true,
    rulerUnit: 'cm'
  };

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB not supported'));
        return;
      }
      var req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains('documents')) {
          var docStore = db.createObjectStore('documents', { keyPath: 'id' });
          docStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          docStore.createIndex('folder', 'folder', { unique: false });
        }
        if (!db.objectStoreNames.contains('templates')) {
          db.createObjectStore('templates', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'name' });
        }
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('fonts')) {
          db.createObjectStore('fonts', { keyPath: 'name' });
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv', { keyPath: 'key' });
        }
      };
      req.onsuccess = function (e) {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      req.onerror = function (e) {
        reject(e.target.error || new Error('IndexedDB open error'));
      };
    });
  }

  function txOp(storeName, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, mode);
        var store = tx.objectStore(storeName);
        var result = fn(store);
        tx.oncomplete = function () {
          resolve(result && result.result !== undefined ? result.result : result);
        };
        tx.onerror = function () {
          reject(tx.error || new Error('Transaction failed'));
        };
      });
    });
  }

  function getAll(storeName) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readonly');
        var req = tx.objectStore(storeName).getAll();
        req.onsuccess = function () {
          resolve(req.result || []);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    });
  }

  function getOne(storeName, key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, 'readonly');
        var req = tx.objectStore(storeName).get(key);
        req.onsuccess = function () {
          resolve(req.result || null);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    });
  }

  function putOne(storeName, value) {
    return txOp(storeName, 'readwrite', function (store) {
      return store.put(value);
    });
  }

  function deleteOne(storeName, key) {
    return txOp(storeName, 'readwrite', function (store) {
      return store.delete(key);
    });
  }

  /* ========================================================================
     Tier 1 & 2: Manual Save Documents, Snapshots & Crash Recovery
     ======================================================================== */
  function saveDocument(doc) {
    if (!doc || !doc.id) return Promise.reject(new Error('Invalid document'));
    doc.updatedAt = Date.now();
    try {
      global.localStorage.setItem('ewe_last_doc_id', doc.id);
      global.localStorage.setItem('ewe_crash_draft', JSON.stringify({
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updatedAt,
        contentHtml: doc.contentHtml,
        pageSetup: doc.pageSetup
      }));
    } catch (e) {
      // Ignore quota errors
    }
    return putOne('documents', doc);
  }

  function getDocument(id) {
    return getOne('documents', id);
  }

  function listDocuments() {
    return getAll('documents').then(function (docs) {
      docs.sort(function (a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
      return docs;
    });
  }

  function deleteDocument(id) {
    return deleteOne('documents', id);
  }

  function saveSnapshot(doc) {
    if (!doc || !doc.id) return Promise.resolve();
    var snap = {
      id: doc.id + '_' + Date.now(),
      docId: doc.id,
      title: doc.title,
      savedAt: Date.now(),
      contentHtml: doc.contentHtml,
      pageSetup: doc.pageSetup
    };
    return putOne('snapshots', snap).then(function () {
      return getAll('snapshots').then(function (all) {
        if (all.length > 20) {
          all.sort(function (a, b) { return a.savedAt - b.savedAt; });
          var toRemove = all.slice(0, all.length - 20);
          return Promise.all(toRemove.map(function (s) {
            return deleteOne('snapshots', s.id);
          }));
        }
      });
    });
  }

  function getCrashDraft() {
    try {
      var raw = global.localStorage.getItem('ewe_crash_draft');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clearCrashDraft() {
    try {
      global.localStorage.removeItem('ewe_crash_draft');
    } catch (e) {
      // Ignore
    }
  }

  /* ========================================================================
     Custom Folders & Templates
     ======================================================================== */
  function listFolders() {
    return getAll('folders').then(function (items) {
      var names = ['Drafts'];
      items.forEach(function (it) {
        if (it && it.name && names.indexOf(it.name) === -1) names.push(it.name);
      });
      return names;
    });
  }

  function createFolder(name) {
    var clean = String(name || '').trim();
    if (!clean) return Promise.reject(new Error('Folder name required'));
    return putOne('folders', { name: clean, createdAt: Date.now() });
  }

  function listCustomTemplates() {
    return getAll('templates');
  }

  function saveCustomTemplate(tpl) {
    if (!tpl || !tpl.id) return Promise.reject(new Error('Invalid template'));
    return putOne('templates', tpl);
  }

  function deleteCustomTemplate(id) {
    return deleteOne('templates', id);
  }

  /* ========================================================================
     Settings & KV
     ======================================================================== */
  function loadSettings() {
    return getOne('kv', 'settings').then(function (row) {
      var saved = row && row.value ? row.value : {};
      return Object.assign({}, DEFAULT_SETTINGS, saved);
    }).catch(function () {
      try {
        var raw = global.localStorage.getItem('ewe_settings');
        return Object.assign({}, DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
      } catch (e) {
        return Object.assign({}, DEFAULT_SETTINGS);
      }
    });
  }

  function saveSettings(settings) {
    var merged = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    try {
      global.localStorage.setItem('ewe_settings', JSON.stringify(merged));
    } catch (e) {
      // Ignore
    }
    return putOne('kv', { key: 'settings', value: merged }).then(function () {
      return merged;
    });
  }

  /* ========================================================================
     Custom User Fonts (.ttf / .otf / .woff2)
     ======================================================================== */
  function registerFontInDom(name, dataUrl) {
    if (!global.FontFace) return Promise.resolve();
    try {
      var face = new global.FontFace(name, 'url(' + dataUrl + ')');
      return face.load().then(function (loaded) {
        global.document.fonts.add(loaded);
        return true;
      });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function saveCustomFont(name, dataUrl) {
    var cleanName = String(name || '').replace(/\.[^/.]+$/, '').trim();
    if (!cleanName) return Promise.reject(new Error('Invalid font name'));
    return putOne('fonts', { name: cleanName, dataUrl: dataUrl, addedAt: Date.now() })
      .then(function () {
        return registerFontInDom(cleanName, dataUrl);
      })
      .then(function () {
        return cleanName;
      });
  }

  function loadAllCustomFonts() {
    return getAll('fonts').then(function (list) {
      return Promise.all(list.map(function (f) {
        return registerFontInDom(f.name, f.dataUrl).then(function () {
          return f.name;
        });
      }));
    }).catch(function () {
      return [];
    });
  }

  /* ========================================================================
     Tier 3: Full JSON Backup & Restore
     ======================================================================== */
  function exportFullBackup() {
    return Promise.all([
      listDocuments(),
      listCustomTemplates(),
      getAll('folders'),
      loadSettings()
    ]).then(function (res) {
      return {
        app: 'EASY WORD EDITOR',
        version: 1,
        exportedAt: new Date().toISOString(),
        documents: res[0],
        templates: res[1],
        folders: res[2],
        settings: res[3]
      };
    });
  }

  function importFullBackup(backupObj) {
    if (!backupObj || typeof backupObj !== 'object' || !Array.isArray(backupObj.documents)) {
      return Promise.reject(new Error('Invalid EASY WORD EDITOR JSON backup'));
    }
    var tasks = [];
    backupObj.documents.forEach(function (doc) {
      if (doc && doc.id) tasks.push(putOne('documents', doc));
    });
    if (Array.isArray(backupObj.templates)) {
      backupObj.templates.forEach(function (tpl) {
        if (tpl && tpl.id) tasks.push(putOne('templates', tpl));
      });
    }
    if (Array.isArray(backupObj.folders)) {
      backupObj.folders.forEach(function (fld) {
        if (fld && fld.name) tasks.push(putOne('folders', fld));
      });
    }
    if (backupObj.settings) {
      tasks.push(saveSettings(backupObj.settings));
    }
    return Promise.all(tasks).then(function () {
      return backupObj.documents.length;
    });
  }

  /* ========================================================================
     Native Android Bridge (Documents/EASY WORD EDITOR/) & Web Fallback
     ======================================================================== */
  function isAndroidNative() {
    return !!(global.AndroidOffice && typeof global.AndroidOffice.saveToDownloads === 'function');
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onloadend = function () {
        resolve(reader.result || '');
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function saveExportFile(blobOrBase64, fileName, mimeType, subFolder) {
    var folder = subFolder || 'Other';
    if (isAndroidNative()) {
      var p = typeof blobOrBase64 === 'string'
        ? Promise.resolve(blobOrBase64)
        : blobToBase64(blobOrBase64);
      return p.then(function (b64) {
        var raw = global.AndroidOffice.saveToDownloads(b64, fileName, mimeType, folder);
        try {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.ok === false) {
            return Promise.reject(new Error(parsed.error || 'Export failed'));
          }
          return parsed;
        } catch (e) {
          return { ok: true, fileName: fileName, path: 'Documents/EASY WORD EDITOR/' + folder + '/' + fileName };
        }
      });
    }

    if (typeof blobOrBase64 === 'string') {
      var arr = blobOrBase64.split(',');
      var bstr = atob(arr.length > 1 ? arr[1] : arr[0]);
      var n = bstr.length;
      var u8 = new Uint8Array(n);
      while (n--) u8[n] = bstr.charCodeAt(n);
      blobOrBase64 = new Blob([u8], { type: mimeType || 'application/octet-stream' });
    }
    if (typeof global.saveAs === 'function') {
      global.saveAs(blobOrBase64, fileName);
    } else {
      var url = URL.createObjectURL(blobOrBase64);
      var a = global.document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    }
    return Promise.resolve({ ok: true, fileName: fileName, path: 'Documents/EASY WORD EDITOR/' + folder + '/' + fileName });
  }

  EWE.storage = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    openDB: openDB,
    saveDocument: saveDocument,
    getDocument: getDocument,
    listDocuments: listDocuments,
    deleteDocument: deleteDocument,
    saveSnapshot: saveSnapshot,
    getCrashDraft: getCrashDraft,
    clearCrashDraft: clearCrashDraft,
    listFolders: listFolders,
    createFolder: createFolder,
    listCustomTemplates: listCustomTemplates,
    saveCustomTemplate: saveCustomTemplate,
    deleteCustomTemplate: deleteCustomTemplate,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    saveCustomFont: saveCustomFont,
    loadAllCustomFonts: loadAllCustomFonts,
    exportFullBackup: exportFullBackup,
    importFullBackup: importFullBackup,
    isAndroidNative: isAndroidNative,
    saveExportFile: saveExportFile,
    blobToBase64: blobToBase64
  };
})(window);
