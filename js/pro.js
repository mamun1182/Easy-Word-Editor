/* ==========================================================================
   EASY WORD EDITOR - Find/Replace, Stats, Spell Helper, Locks & Navigation
   Shared Namespace: window.EWE.pro
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function openFindReplaceModal() {
    EWE.ui.openModal({
      title: '🔎 Find & Replace',
      html:
        '<div class="field-group"><label class="field-label">Find What</label><input id="frFind" class="form-input" type="text" placeholder="খুঁজুন..." /></div>' +
        '<div class="field-group"><label class="field-label">Replace With</label><input id="frRep" class="form-input" type="text" placeholder="নতুন লেখা..." /></div>' +
        '<label class="checkbox-inline"><input id="frCase" type="checkbox" /> Match Case</label>',
      buttons: [
        {
          label: 'Find Next',
          className: 'btn',
          onClick: function () {
            var q = global.document.getElementById('frFind').value;
            var mc = global.document.getElementById('frCase').checked;
            if (!q) return;
            if (typeof global.find === 'function') {
              var ok = global.find(q, mc, false, true, false, false, false);
              if (!ok) EWE.ui.showToast('লেখাটি আর পাওয়া যায়নি');
            }
          }
        },
        {
          label: 'Replace All',
          className: 'btn btn-primary',
          onClick: function () {
            var q = global.document.getElementById('frFind').value;
            var rep = global.document.getElementById('frRep').value;
            var mc = global.document.getElementById('frCase').checked;
            if (!q) return;

            var regex = new RegExp(escapeRegExp(q), mc ? 'g' : 'gi');
            var count = 0;
            global.document.querySelectorAll('#pagesContainer .doc-page-body').forEach(function (body) {
              var walker = global.document.createTreeWalker(body, NodeFilter.SHOW_TEXT, null, false);
              var node;
              while ((node = walker.nextNode())) {
                if (regex.test(node.nodeValue)) {
                  regex.lastIndex = 0;
                  node.nodeValue = node.nodeValue.replace(regex, function () {
                    count++;
                    return rep;
                  });
                }
              }
            });
            EWE.doc.markDirty('Replace All');
            EWE.pagination.scheduleReflow();
            EWE.ui.closeModal();
            EWE.ui.showToast(count + 'টি স্থানে পরিবর্তন হয়েছে');
          }
        },
        { label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openStatsModal() {
    EWE.doc.syncFromDom();
    var s = EWE.doc.getStats();
    EWE.ui.openModal({
      title: '📊 Document Statistics',
      html:
        '<div class="modal-grid-2">' +
          '<div class="doc-item-card"><div>Pages</div><strong>' + s.pages + '</strong></div>' +
          '<div class="doc-item-card"><div>Words</div><strong>' + s.words + '</strong></div>' +
          '<div class="doc-item-card"><div>Characters</div><strong>' + s.chars + '</strong></div>' +
          '<div class="doc-item-card"><div>No Spaces</div><strong>' + s.charsNoSpace + '</strong></div>' +
          '<div class="doc-item-card"><div>Paragraphs</div><strong>' + s.paragraphs + '</strong></div>' +
        '</div>',
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: EWE.ui.closeModal }]
    });
  }

  function openSpellHelperModal() {
    EWE.doc.syncFromDom();
    var temp = global.document.createElement('div');
    temp.innerHTML = EWE.doc.getCurrent().contentHtml || '';
    var text = temp.innerText || '';

    var commonFixes = [
      { wrong: 'অত্যাধিক', right: 'অত্যধিক' },
      { wrong: 'আকাংখা', right: 'আকাঙ্ক্ষা' },
      { wrong: 'সামীচীন', right: 'সমীচীন' },
      { wrong: 'দুরাবস্থা', right: 'দুরবস্থা' },
      { wrong: 'ইতিমধ্যে', right: 'ইতোমধ্যে' },
      { wrong: 'ভূল', right: 'ভুল' },
      { wrong: 'সরকারী', right: 'সরকারি' },
      { wrong: 'বেসরকারী', right: 'বেসরকারি' },
      { wrong: 'আইনজীবি', right: 'আইনজীবী' },
      { wrong: 'হলফনামা', right: 'হলফনামা (শুদ্ধ)' }
    ];

    var foundHints = [];
    commonFixes.forEach(function (item) {
      if (item.wrong !== 'হলফনামা' && text.indexOf(item.wrong) !== -1) {
        foundHints.push('<li><b>' + item.wrong + '</b> → শুদ্ধ রূপ: <b>' + item.right + '</b></li>');
      }
    });
    if (/  +/.test(text)) {
      foundHints.push('<li>একাধিক বাড়তি ফাঁকা স্পেস (Double Space) পাওয়া গেছে।</li>');
    }

    EWE.ui.openModal({
      title: '✓ Bangla & English Spell Helper',
      html:
        '<p class="muted-note">ইংরেজি বানান সিস্টেম Spellcheck (লাল দাগ) দিয়ে পরীক্ষা করা হচ্ছে। বাংলা কমন বানান পর্যালোচনা:</p>' +
        (foundHints.length
          ? '<ul style="padding-left:18px;font-size:13px;">' + foundHints.join('') + '</ul>'
          : '<div class="empty-hint">সাধারণ বাংলা বানান ও স্পেসিং পরিষ্কার আছে।</div>'),
      buttons: [
        {
          label: 'বাড়তি স্পেস ঠিক করুন',
          className: 'btn',
          onClick: function () {
            global.document.querySelectorAll('#pagesContainer .doc-page-body').forEach(function (b) {
              var w = global.document.createTreeWalker(b, NodeFilter.SHOW_TEXT, null, false);
              var n;
              while ((n = w.nextNode())) {
                n.nodeValue = n.nodeValue.replace(/ {2,}/g, ' ');
              }
            });
            EWE.doc.markDirty('Fix Spaces');
            EWE.ui.closeModal();
            EWE.ui.showToast('বাড়তি স্পেস ঠিক করা হয়েছে');
          }
        },
        { label: 'Close', className: 'btn btn-primary', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openDocLockModal() {
    var doc = EWE.doc.getCurrent();
    if (doc.locked) {
      EWE.ui.openModal({
        title: '🔓 ডকুমেন্ট আনলক করুন',
        html: doc.passwordHash
          ? '<div class="field-group"><label class="field-label">পাসওয়ার্ড দিন</label><input id="dlPass" class="form-input" type="password" /></div>'
          : '<p>ডকুমেন্টটি Read-Only লক করা আছে। আনলক করতে চান?</p>',
        buttons: [
          {
            label: 'Unlock',
            className: 'btn btn-primary',
            onClick: function () {
              if (doc.passwordHash) {
                var entered = global.document.getElementById('dlPass').value || '';
                if (EWE.doc.simpleHash(entered) !== doc.passwordHash) {
                  EWE.ui.showToast('ভুল পাসওয়ার্ড');
                  return;
                }
              }
              doc.locked = false;
              EWE.ui.closeModal();
              EWE.pagination.renderDocument(false);
              EWE.doc.markDirty('Unlock Document');
              EWE.ui.showToast('ডকুমেন্ট আনলক হয়েছে');
            }
          },
          { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
        ]
      });
      return;
    }

    EWE.ui.openModal({
      title: '🔒 Document Protection',
      html:
        '<p class="muted-note">ডকুমেন্টটি Read-Only লক করলে কেউ ভুল করে লেখা পরিবর্তন করতে পারবে না। চাইলে পাসওয়ার্ডও সেট করতে পারেন:</p>' +
        '<div class="field-group"><label class="field-label">Password (ঐচ্ছিক)</label><input id="dlNewPass" class="form-input" type="password" placeholder="খালি রাখলে শুধু Read-Only লক হবে" /></div>',
      buttons: [
        {
          label: 'Lock Document',
          className: 'btn btn-primary',
          onClick: function () {
            var pw = global.document.getElementById('dlNewPass').value || '';
            doc.passwordHash = pw ? EWE.doc.simpleHash(pw) : '';
            doc.locked = true;
            EWE.ui.closeModal();
            EWE.pagination.renderDocument(false);
            EWE.doc.markDirty('Lock Document');
            EWE.ui.showToast('ডকুমেন্ট লক করা হয়েছে');
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function openPageLockModal() {
    var doc = EWE.doc.getCurrent();
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page').length || 1;
    var items = '';
    for (var p = 1; p <= pages; p++) {
      var locked = doc.lockedPages.indexOf(p) !== -1;
      items += '<button type="button" class="btn btn-sm pg-lock-btn' + (locked ? ' btn-danger-soft' : '') + '" data-p="' + p + '">Page ' + p + ': ' + (locked ? '🔒 Locked' : '🔓 Unlocked') + '</button>';
    }
    EWE.ui.openModal({
      title: '🛡️ Page / Section Lock',
      html: '<div class="modal-grid-2">' + items + '</div>',
      buttons: [{ label: 'Done', className: 'btn btn-primary', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.pg-lock-btn').forEach(function (b) {
          b.addEventListener('click', function () {
            var pn = Number(b.dataset.p);
            var idx = doc.lockedPages.indexOf(pn);
            if (idx === -1) doc.lockedPages.push(pn);
            else doc.lockedPages.splice(idx, 1);
            var nowLocked = doc.lockedPages.indexOf(pn) !== -1;
            b.textContent = 'Page ' + pn + ': ' + (nowLocked ? '🔒 Locked' : '🔓 Unlocked');
            b.classList.toggle('btn-danger-soft', nowLocked);
            EWE.pagination.renderDocument(false);
            EWE.doc.markDirty('Page Lock');
          });
        });
      }
    });
  }

  function openHistoryModal() {
    var list = EWE.doc.getHistoryList();
    var html = list.slice().reverse().map(function (h) {
      return '<button type="button" class="btn btn-sm hist-step' + (h.active ? ' btn-primary' : '') + '" data-idx="' + h.index + '" style="justify-content:space-between;">' +
        '<span>' + h.label + '</span><span>' + new Date(h.timestamp).toLocaleTimeString() + '</span>' +
      '</button>';
    }).join('');
    EWE.ui.openModal({
      title: '🕘 Undo / Redo History',
      html: '<div style="display:flex;flex-direction:column;gap:6px;">' + html + '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.hist-step').forEach(function (b) {
          b.addEventListener('click', function () {
            EWE.doc.applyHistoryEntry(Number(b.dataset.idx));
            EWE.pagination.renderDocument(false);
            EWE.app.updateUndoRedoButtons();
            EWE.ui.closeModal();
          });
        });
      }
    });
  }

  function openNavigationPanel() {
    var pages = global.document.querySelectorAll('#pagesContainer .doc-page');
    var itemsHtml = '';
    pages.forEach(function (pg, idx) {
      itemsHtml += '<button type="button" class="btn btn-sm nav-jump" data-type="page" data-idx="' + idx + '" style="justify-content:flex-start;">📄 Page ' + (idx + 1) + '</button>';
      pg.querySelectorAll('h1, h2, h3').forEach(function (h, hIdx) {
        var txt = (h.textContent || '').trim();
        if (txt) {
          itemsHtml += '<button type="button" class="btn btn-sm nav-jump" data-type="heading" data-idx="' + idx + '" data-h="' + hIdx + '" style="justify-content:flex-start;margin-left:14px;">↳ ' + txt.slice(0, 42) + '</button>';
        }
      });
    });

    EWE.ui.openModal({
      title: '🧭 Document Navigation',
      html: '<div style="display:flex;flex-direction:column;gap:6px;">' + itemsHtml + '</div>',
      buttons: [{ label: 'Close', className: 'btn', onClick: EWE.ui.closeModal }],
      onMount: function (body) {
        body.querySelectorAll('.nav-jump').forEach(function (b) {
          b.addEventListener('click', function () {
            var pg = pages[Number(b.dataset.idx)];
            EWE.ui.closeModal();
            if (pg) {
              if (b.dataset.type === 'heading') {
                var hs = pg.querySelectorAll('h1, h2, h3');
                var target = hs[Number(b.dataset.h)] || pg;
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
              } else {
                pg.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }
          });
        });
      }
    });
  }

  function init() {
    var byId = function (id) { return global.document.getElementById(id); };
    byId('btnFindReplace').addEventListener('click', openFindReplaceModal);
    byId('btnDocStats').addEventListener('click', openStatsModal);
    byId('btnSpellHelper').addEventListener('click', openSpellHelperModal);
    byId('btnDocLock').addEventListener('click', openDocLockModal);
    byId('btnPageLock').addEventListener('click', openPageLockModal);
    byId('btnHistoryPanel').addEventListener('click', openHistoryModal);
    byId('btnOpenNavPanel').addEventListener('click', openNavigationPanel);
  }

  EWE.pro = {
    init: init,
    openFindReplaceModal: openFindReplaceModal
  };
})(window);
