/* ==========================================================================
   EASY WORD EDITOR - Folders, Search, Sort, Rename, Duplicate & Exports
   Shared Namespace: window.EWE.files
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    activeTab: 'all', // 'all' | folderName | 'exports-PDF' | 'exports-Word' | 'exports-Images' | 'exports-Backups'
    searchQuery: '',
    sortBy: 'updated-desc'
  };

  function renderFolderTabs() {
    var tabsWrap = global.document.getElementById('folderTabs');
    if (!tabsWrap) return;

    EWE.storage.listFolders().then(function (customFolders) {
      var fixed = [
        { key: 'all', label: 'All Saved' }
      ];
      customFolders.forEach(function (f) {
        fixed.push({ key: f, label: f });
      });
      fixed.push(
        { key: 'exports-PDF', label: 'Documents / PDF' },
        { key: 'exports-Word', label: 'Documents / Word' },
        { key: 'exports-Images', label: 'Documents / Images' },
        { key: 'exports-Backups', label: 'Documents / Backups' }
      );

      tabsWrap.innerHTML = '';
      fixed.forEach(function (item) {
        var btn = global.document.createElement('button');
        btn.type = 'button';
        btn.className = 'folder-tab' + (state.activeTab === item.key ? ' active' : '');
        btn.dataset.folder = item.key;
        btn.textContent = item.label;
        btn.addEventListener('click', function () {
          state.activeTab = item.key;
          refreshList();
        });
        tabsWrap.appendChild(btn);
      });
    });
  }

  function renderExportsList(subFolder, container) {
    if (!EWE.storage.isAndroidNative()) {
      container.innerHTML = '<div class="empty-hint">Android APK-তে সেভ করা Documents/EASY WORD EDITOR/' + subFolder + ' ফাইলগুলো এখানে দেখা যাবে।</div>';
      return;
    }

    var raw = global.AndroidOffice.listExports(subFolder);
    var items = [];
    try { items = JSON.parse(raw) || []; } catch (e) { items = []; }

    if (state.searchQuery) {
      var q = state.searchQuery.toLowerCase();
      items = items.filter(function (it) {
        return (it.name || '').toLowerCase().indexOf(q) !== -1;
      });
    }

    if (items.length === 0) {
      container.innerHTML = '<div class="empty-hint">Documents/EASY WORD EDITOR/' + subFolder + ' ফোল্ডারটি খালি।</div>';
      return;
    }

    container.innerHTML = '';
    items.forEach(function (it) {
      var card = global.document.createElement('div');
      card.className = 'doc-item-card';
      var kb = Math.max(1, Math.round((it.size || 0) / 1024));
      var isWord = subFolder === 'Word' && /\.docx$/i.test(it.name || '');

      card.innerHTML =
        '<div class="doc-item-info">' +
          '<div class="doc-item-title">' + it.name + '</div>' +
          '<div class="doc-item-meta">' + kb + ' KB • ' + new Date(it.modified || Date.now()).toLocaleString() + '</div>' +
        '</div>' +
        '<div class="doc-item-actions">' +
          (isWord ? '<button class="btn btn-sm btn-exp-edit" type="button">Edit</button>' : '') +
          '<button class="btn btn-sm btn-exp-open" type="button">Open</button>' +
          '<button class="btn btn-sm btn-exp-share" type="button">Share</button>' +
          '<button class="btn btn-sm btn-danger-soft btn-exp-del" type="button">✕</button>' +
        '</div>';

      var editBtn = card.querySelector('.btn-exp-edit');
      if (editBtn && global.AndroidOffice.readExportBase64 && EWE.docx) {
        editBtn.addEventListener('click', function () {
          try {
            var b64 = global.AndroidOffice.readExportBase64(subFolder, it.name);
            if (!b64) return EWE.ui.showToast('ফাইল পড়া যায়নি');
            var bin = atob(b64);
            var bytes = new Uint8Array(bin.length);
            for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
            EWE.docx.importDocxFile(bytes.buffer, it.name);
          } catch (e) {
            EWE.ui.showToast('DOCX খুলতে সমস্যা হয়েছে');
          }
        });
      }

      card.querySelector('.btn-exp-open').addEventListener('click', function () {
        global.AndroidOffice.openExport(subFolder, it.name, it.mimeType || '*/*');
      });
      card.querySelector('.btn-exp-share').addEventListener('click', function () {
        global.AndroidOffice.shareExport(subFolder, it.name, it.mimeType || '*/*');
      });
      card.querySelector('.btn-exp-del').addEventListener('click', function () {
        if (global.AndroidOffice.deleteExport(subFolder, it.name)) {
          EWE.ui.showToast('ফাইল ডিলিট হয়েছে');
          refreshList();
        }
      });
      container.appendChild(card);
    });
  }

  function openRenameModal(doc) {
    EWE.ui.openModal({
      title: 'ডকুমেন্ট রিনেম / ফোল্ডার পরিবর্তন',
      html:
        '<div class="field-group"><label class="field-label">নতুন নাম</label><input id="fmRenameInp" class="form-input" type="text" value="' + (doc.title || '').replace(/"/g, '&quot;') + '" /></div>' +
        '<div class="field-group"><label class="field-label">ফোল্ডার</label><input id="fmFolderInp" class="form-input" type="text" value="' + (doc.folder || 'Drafts').replace(/"/g, '&quot;') + '" /></div>',
      buttons: [
        {
          label: 'Save',
          className: 'btn btn-primary',
          onClick: function () {
            doc.title = global.document.getElementById('fmRenameInp').value.trim() || doc.title;
            doc.folder = global.document.getElementById('fmFolderInp').value.trim() || 'Drafts';
            EWE.storage.createFolder(doc.folder).catch(function () {});
            EWE.storage.saveDocument(doc).then(function () {
              EWE.ui.closeModal();
              refreshList();
            });
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function refreshList() {
    renderFolderTabs();
    var container = global.document.getElementById('filesListContainer');
    if (!container) return;

    if (state.activeTab.indexOf('exports-') === 0) {
      renderExportsList(state.activeTab.replace('exports-', ''), container);
      return;
    }

    EWE.storage.listDocuments().then(function (docs) {
      var list = docs.filter(function (d) {
        if (state.activeTab !== 'all' && (d.folder || 'Drafts') !== state.activeTab) return false;
        if (state.searchQuery) {
          var q = state.searchQuery.toLowerCase();
          return (d.title || '').toLowerCase().indexOf(q) !== -1;
        }
        return true;
      });

      list.sort(function (a, b) {
        if (state.sortBy === 'name-asc') return (a.title || '').localeCompare(b.title || '');
        if (state.sortBy === 'type-asc') return (a.pageSetup && a.pageSetup.paper || '').localeCompare(b.pageSetup && b.pageSetup.paper || '');
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });

      if (list.length === 0) {
        container.innerHTML = '<div class="empty-hint">কোনো সেভ করা ডকুমেন্ট পাওয়া যায়নি।</div>';
        return;
      }

      container.innerHTML = '';
      list.forEach(function (d) {
        var card = global.document.createElement('div');
        card.className = 'doc-item-card';
        var paperLabel = (d.pageSetup && d.pageSetup.paper ? d.pageSetup.paper.toUpperCase() : 'A4');
        card.innerHTML =
          '<div class="doc-item-info">' +
            '<div class="doc-item-title">' + (d.locked ? '🔒 ' : '') + (d.title || 'Untitled') + '</div>' +
            '<div class="doc-item-meta">' + (d.folder || 'Drafts') + ' • ' + paperLabel + ' • ' + new Date(d.updatedAt || Date.now()).toLocaleString() + '</div>' +
          '</div>' +
          '<div class="doc-item-actions">' +
            '<button class="btn btn-sm btn-fm-ren" type="button">Rename</button>' +
            '<button class="btn btn-sm btn-fm-dup" type="button">Copy</button>' +
            '<button class="btn btn-sm btn-danger-soft btn-fm-del" type="button">✕</button>' +
          '</div>';

        card.querySelector('.doc-item-info').addEventListener('click', function () {
          EWE.app.openDocumentInEditor(d);
        });
        card.querySelector('.btn-fm-ren').addEventListener('click', function () {
          openRenameModal(d);
        });
        card.querySelector('.btn-fm-dup').addEventListener('click', function () {
          var copy = JSON.parse(JSON.stringify(d));
          copy.id = 'doc_' + Date.now().toString(36);
          copy.title = (d.title || 'Untitled') + ' (Copy)';
          copy.createdAt = Date.now();
          copy.updatedAt = Date.now();
          EWE.storage.saveDocument(copy).then(function () {
            EWE.ui.showToast('ডুপ্লিকেট তৈরি হয়েছে');
            refreshList();
          });
        });
        card.querySelector('.btn-fm-del').addEventListener('click', function () {
          EWE.ui.openModal({
            title: 'ডিলিট নিশ্চিত করুন',
            html: '<p>আপনি কি <b>' + (d.title || 'Untitled') + '</b> ডিলিট করতে চান?</p>',
            buttons: [
              {
                label: 'Delete',
                className: 'btn btn-danger-soft',
                onClick: function () {
                  EWE.storage.deleteDocument(d.id).then(function () {
                    EWE.ui.closeModal();
                    refreshList();
                  });
                }
              },
              { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
            ]
          });
        });
        container.appendChild(card);
      });
    });
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };

    byId('btnNewFolder').addEventListener('click', function () {
      EWE.ui.openModal({
        title: '+ নতুন ফোল্ডার তৈরি করুন',
        html: '<input id="newFldName" class="form-input" type="text" placeholder="ফোল্ডারের নাম (যেমন: Court Cases)" />',
        buttons: [
          {
            label: 'Create',
            className: 'btn btn-primary',
            onClick: function () {
              var name = global.document.getElementById('newFldName').value.trim();
              if (!name) return;
              EWE.storage.createFolder(name).then(function () {
                EWE.ui.closeModal();
                state.activeTab = name;
                refreshList();
              });
            }
          },
          { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
        ]
      });
    });

    byId('btnImportBackupJson').addEventListener('click', function () {
      byId('btnFullBackupImport').click();
    });

    byId('fileSearchInput').addEventListener('input', function (e) {
      state.searchQuery = e.target.value.trim();
      refreshList();
    });

    byId('fileSortSelect').addEventListener('change', function (e) {
      state.sortBy = e.target.value;
      refreshList();
    });
  }

  EWE.files = {
    init: init,
    refreshList: refreshList
  };
})(window);
