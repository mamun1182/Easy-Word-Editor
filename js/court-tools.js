/* ==========================================================================
   EASY WORD EDITOR - Bangladesh Court Document Toolkit & Templates Hub
   Shared Namespace: window.EWE.court
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var BUILTIN_TEMPLATES = [
    {
      id: 'tpl_court_bail',
      category: 'court',
      title: 'জামিনের দরখাস্ত (Bail Application)',
      desc: 'ম্যাজিস্ট্রেট / দায়রা আদালতের ফৌজদারি জামিন আবেদন ফরম্যাট',
      paper: 'legal',
      court: { enabled: true, stampGapMm: 0, leftNoteMarginMm: 24, leftNoteText: 'মামলা নং:\nধারা:\nথানা:' },
      html:
        '<h3 style="text-align:center;">মোকাম বিজ্ঞ চীফ জুডিশিয়াল ম্যাজিস্ট্রেট আদালত, ঢাকা</h3>' +
        '<p style="text-align:center;"><strong>সূত্র: সি.আর / জি.আর মামলা নং ............ / ২০২৬</strong><br/>ধারা: .................. পেনাল কোড, ১৮৬০</p>' +
        '<p style="text-align:center;">রাষ্ট্র<br/>............ বনাম ............<br/>আসামি: .................................... (হাজতি / জামিনপ্রার্থী)</p>' +
        '<p><strong>বিষয়: আসামির জামিনের প্রার্থনা।</strong></p>' +
        '<p>মহোদয়,<br/>বিনীত নিবেদন এই যে, নিম্নস্বাক্ষরকারী আসামি একজন আইনমান্য ও শান্তিপ্রিয় নাগরিক। অত্র মামলায় উদ্দেশ্যপ্রণোদিতভাবে এবং হয়রানির উদ্দেশ্যে তাহাকে জড়ানো হইয়াছে।</p>' +
        '<p>১। আসামির বিরুদ্ধে সুনির্দিষ্ট কোনো অভিযোগ নাই এবং তদন্তের স্বার্থে তাহাকে আর আটক রাখার প্রয়োজন নাই।<br/>২। জামিন পাইলে আসামি পলাতক হইবেন না এবং আদালতের সকল নির্দেশ মানিয়া চলিবেন।</p>' +
        '<p>অতএব, বিজ্ঞ আদালতের নিকট আকুল আবেদন এই যে, আসামিকে অত্র মামলায় জামিনে মুক্তি দানের আদেশ প্রদান করিতে মর্জি হয়।</p>' +
        '<p style="text-align:right;margin-top:24pt;">নিবেদক,<br/>............................<br/>অ্যাডভোকেট, আসামিপক্ষ</p>'
    },
    {
      id: 'tpl_court_petition',
      category: 'court',
      title: 'আবেদনপত্র (Court Petition)',
      desc: 'যেকোনো দেওয়ানি বা ফৌজদারি আদালতে সাধারণ দরখাস্ত ফরম্যাট',
      paper: 'legal',
      court: { enabled: true, stampGapMm: 0, leftNoteMarginMm: 24, leftNoteText: 'মামলা নং:\nতারিখ:' },
      html:
        '<h3 style="text-align:center;">মোকাম বিজ্ঞ সিনিয়র সহকারী জজ আদালত</h3>' +
        '<p style="text-align:center;"><strong>দেওয়ানি মোকদ্দমা নং ............ / ২০২৬</strong></p>' +
        '<p>বাদী: ....................................<br/>— বনাম —<br/>বিবাদী: ....................................</p>' +
        '<p><strong>বিষয়: .................................... মঞ্জুরের আবেদন।</strong></p>' +
        '<p>মহোদয়,<br/>বিনীত নিবেদন এই যে, অত্র মোকদ্দমার পরবর্তী ধার্য তারিখের পূর্বে নিম্নবর্ণিত কারণে অত্র দরখাস্ত দাখিল করা একান্ত আবশ্যক হইয়া পড়িয়াছে।</p>' +
        '<p>অতএব, ন্যায়বিচারের স্বার্থে আবেদনটি মঞ্জুর করিতে বিজ্ঞ আদালতের মর্জি হয়।</p>' +
        '<p style="text-align:right;margin-top:24pt;">বিনীত,<br/>............................<br/>অ্যাডভোকেট</p>'
    },
    {
      id: 'tpl_court_plaint',
      category: 'court',
      title: 'আরজি (Plaint — দেওয়ানি মোকদ্দমা)',
      desc: 'বাদী-বিবাদী বিবরণ ও তফসিলসহ দেওয়ানি মামলার আরজি',
      paper: 'legal',
      court: { enabled: true, stampGapMm: 95, leftNoteMarginMm: 24, leftNoteText: 'দেওয়ানি নং:\nতাং:' },
      html:
        '<h3 style="text-align:center;">মোকাম বিজ্ঞ যুগ্ম জেলা জজ আদালত</h3>' +
        '<p style="text-align:center;"><strong>দেওয়ানি মোকদ্দমা নং ............ / ২০২৬</strong><br/>মোকদ্দমার তায়দাদ মূল্য: ............ টাকা</p>' +
        '<p>১। .................................... পিতা: .................... সাং: .................... (বাদী)<br/>— বনাম —<br/>১। .................................... পিতা: .................... সাং: .................... (বিবাদী)</p>' +
        '<p><strong>নালিশের সংক্ষিপ্ত বিবরণ:</strong></p>' +
        '<p>১। তফসিল বর্ণিত সম্পত্তির বৈধ মালিক ও দখলকার বাদী।<br/>২। বিবাদীপক্ষ বেআইনিভাবে দখলচ্যুত করার চেষ্টা করিতেছেন।</p>' +
        '<p><strong>প্রার্থনা:</strong> বাদীর অনুকূলে ডিক্রি প্রদান করা হউক।</p>'
    },
    {
      id: 'tpl_court_affidavit',
      category: 'court',
      title: 'হলফনামা (Affidavit — স্ট্যাম্প গ্যাপসহ)',
      desc: 'নন-জুডিশিয়াল স্ট্যাম্পের ৯৫ মি.মি. ফাঁকা স্থানসহ হলফনামা',
      paper: 'legal',
      court: { enabled: true, stampGapMm: 95, leftNoteMarginMm: 0, leftNoteText: '' },
      html:
        '<h3 style="text-align:center;text-decoration:underline;">হলফনামা</h3>' +
        '<p>আমি ...................................., পিতা/স্বামী: ...................................., মাতা: ...................................., সাং: ...................................., জাতীয় পরিচয়পত্র নং: ...................................., ধর্ম: ইসলাম, পেশা: ...................., জাতীয়তা: বাংলাদেশি— অত্র হলফনামার মাধ্যমে সজ্ঞানে ঘোষণা ও অঙ্গীকার করিতেছি যে:</p>' +
        '<p>১। আমি বাংলাদেশের একজন স্থায়ী নাগরিক।<br/>২। আমার উপরোক্ত নাম, ঠিকানা ও বিবরণ সম্পূর্ণ সত্য ও সঠিক।<br/>৩। অত্র হলফনামায় বর্ণিত তথ্যাদি ভবিষ্যতে কোনো প্রকার অসত্য প্রমাণিত হইলে আমি আইনগতভাবে দায়ী থাকিব।</p>' +
        '<p>উপরোক্ত বয়ান পড়িয়া এবং বুঝিয়া অত্র হলফনামায় নিজ নাম স্বাক্ষর করিলাম।</p>' +
        '<p style="text-align:right;margin-top:26pt;">হলফকারীর স্বাক্ষর<br/>....................................</p>'
    },
    {
      id: 'tpl_court_deed',
      category: 'court',
      title: 'চুক্তিপত্র (Agreement / Deed)',
      desc: 'স্ট্যাম্প কাগজে লেখার উপযোগী দ্বিপাক্ষিক চুক্তিনামা',
      paper: 'legal',
      court: { enabled: true, stampGapMm: 102, leftNoteMarginMm: 0, leftNoteText: '' },
      html:
        '<h3 style="text-align:center;text-decoration:underline;">দ্বিপাক্ষিক চুক্তিপত্র</h3>' +
        '<p>অদ্য ............ খ্রিস্টাব্দ তারিখে নিম্নবর্ণিত ১ম পক্ষ ও ২য় পক্ষের মধ্যে অত্র চুক্তিপত্র সম্পাদিত হইল:</p>' +
        '<p><strong>১ম পক্ষ:</strong> .................................... পিতা: .................... সাং: ....................<br/><strong>২য় পক্ষ:</strong> .................................... পিতা: .................... সাং: ....................</p>' +
        '<p><strong>শর্তাবলি:</strong><br/>১। উভয় পক্ষ অত্র চুক্তির সকল শর্ত মানিয়া চলিতে বাধ্য থাকিবেন।<br/>২। ....................................</p>' +
        '<p style="margin-top:24pt;">১ম পক্ষের স্বাক্ষর: .................... &nbsp;&nbsp;&nbsp;&nbsp; ২য় পক্ষের স্বাক্ষর: ....................</p>' +
        '<p>সাক্ষীগণের স্বাক্ষর:<br/>১। ....................<br/>২। ....................</p>'
    },
    {
      id: 'tpl_gen_letter',
      category: 'general',
      title: 'অফিসিয়াল আবেদন / চিঠি',
      desc: 'দাপ্তরিক আবেদনপত্র ও নোটিশের পরিচ্ছন্ন A4 ফরম্যাট',
      paper: 'a4',
      court: { enabled: false, stampGapMm: 0, leftNoteMarginMm: 0, leftNoteText: '' },
      html:
        '<p>তারিখ: ....................</p>' +
        '<p>বরাবর,<br/>....................................<br/>....................................</p>' +
        '<p><strong>বিষয়: .................................... প্রসঙ্গে।</strong></p>' +
        '<p>মহোদয়,<br/>যথাবিহিত সম্মানপূর্বক নিবেদন এই যে, ........................................................................</p>' +
        '<p>অতএব, মহোদয়ের নিকট বিনীত অনুরোধ, বিষয়টি বিবেচনা করিয়া প্রয়োজনীয় ব্যবস্থা গ্রহণের মর্জি হয়।</p>' +
        '<p style="margin-top:20pt;">বিনীত নিবেদক,<br/>নাম: ....................<br/>পদবি/মোবাইল: ....................</p>'
    },
    {
      id: 'tpl_gen_cv',
      category: 'general',
      title: 'বায়োডাটা / সিভি (CV / Resume)',
      desc: 'চাকরি বা পেশাদার প্রোফাইলের জন্য প্রস্তুত বায়োডাটা টেমপ্লেট',
      paper: 'a4',
      court: { enabled: false, stampGapMm: 0, leftNoteMarginMm: 0, leftNoteText: '' },
      html:
        '<h2 style="text-align:center;margin-bottom:2pt;">আপনার পূর্ণ নাম</h2>' +
        '<p style="text-align:center;color:#475569;">ঠিকানা • মোবাইল: ০১XXXXXXXXX • Email: name@example.com</p><hr/>' +
        '<h3>Career Objective</h3><p>To work in a challenging and growth-oriented environment where my skills contribute effectively.</p>' +
        '<h3>Education</h3><table class="ewe-table"><tbody><tr><th>Exam</th><th>Board/University</th><th>Year</th><th>Result</th></tr><tr><td>Honours</td><td>National University</td><td>2024</td><td>CGPA 3.50</td></tr></tbody></table>' +
        '<h3>Skills</h3><ul><li>MS Word &amp; Document Drafting</li><li>Bangla &amp; English Typing</li></ul>'
    }
  ];

  var currentCategory = 'all';

  function openCourtToolsModal() {
    var doc = EWE.doc.getCurrent();
    var c = doc.pageSetup.court;

    EWE.ui.openModal({
      title: '⚖️ Bangladesh Court Toolkit',
      html:
        '<div class="disclaimer-banner" style="margin:0;">রেডিমেড নমুনাগুলো সম্পাদনাযোগ্য; ব্যবহারের পূর্বে প্রয়োজন অনুযায়ী যাচাই করে নিন।</div>' +
        '<label class="checkbox-inline"><input id="ctEnable" type="checkbox"' + (c.enabled ? ' checked' : '') + ' /> Enable Court Stamp &amp; Margin Mode</label>' +
        '<div class="field-group"><label class="field-label">উপরের স্ট্যাম্পের ফাঁকা জায়গা (mm)</label>' +
          '<select id="ctGapPreset" class="form-select">' +
            '<option value="0"' + (c.stampGapMm === 0 ? ' selected' : '') + '>0 mm (No Stamp Gap)</option>' +
            '<option value="76"' + (c.stampGapMm === 76 ? ' selected' : '') + '>76 mm (3 inch)</option>' +
            '<option value="95"' + (c.stampGapMm === 95 ? ' selected' : '') + '>95 mm (Non-Judicial Standard)</option>' +
            '<option value="102"' + (c.stampGapMm === 102 ? ' selected' : '') + '>102 mm (4 inch Cartridge)</option>' +
            '<option value="custom">Custom (mm)</option>' +
          '</select>' +
          '<input id="ctGapCustom" class="form-input" type="number" min="0" max="200" value="' + (c.stampGapMm || 0) + '" />' +
        '</div>' +
        '<div class="modal-grid-2">' +
          '<div class="field-group"><label class="field-label">Left Note Margin (mm)</label><input id="ctLeftW" class="form-input" type="number" min="0" max="60" value="' + (c.leftNoteMarginMm || 0) + '" /></div>' +
          '<div class="field-group"><label class="field-label">Note Text</label><input id="ctNoteTxt" class="form-input" type="text" value="' + (c.leftNoteText || '').replace(/\n/g, ' | ').replace(/"/g, '&quot;') + '" /></div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">' +
          '<button id="btnCtInsertSign" class="btn btn-sm" type="button">+ স্বাক্ষর ব্লক</button>' +
          '<button id="btnCtSaveTpl" class="btn btn-sm" type="button">⭐ Save as Template</button>' +
          '<button id="btnCtBrowseTpls" class="btn btn-sm" type="button">📑 Templates</button>' +
        '</div>',
      buttons: [
        {
          label: 'Apply Court Settings',
          className: 'btn btn-primary',
          onClick: function () {
            c.enabled = global.document.getElementById('ctEnable').checked;
            c.stampGapMm = Number(global.document.getElementById('ctGapCustom').value) || 0;
            c.leftNoteMarginMm = Number(global.document.getElementById('ctLeftW').value) || 0;
            c.leftNoteText = global.document.getElementById('ctNoteTxt').value.replace(/\s*\|\s*/g, '\n');
            if (c.enabled && doc.pageSetup.paper === 'a4') {
              doc.pageSetup.paper = 'legal';
              doc.pageSetup.widthMm = 215.9;
              doc.pageSetup.heightMm = 355.6;
            }
            EWE.ui.closeModal();
            EWE.doc.markDirty('Court Settings');
            if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
            else EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        body.querySelector('#ctGapPreset').addEventListener('change', function (e) {
          if (e.target.value !== 'custom') {
            body.querySelector('#ctGapCustom').value = e.target.value;
          }
        });
        body.querySelector('#btnCtInsertSign').addEventListener('click', function () {
          EWE.ui.closeModal();
          EWE.doc.insertHtmlAtCaret(
            '<div style="display:flex;justify-content:space-between;margin-top:26pt;">' +
              '<div>দরখাস্তকারীর স্বাক্ষর<br/>...........................</div>' +
              '<div style="text-align:right;">বিনীত,<br/>অ্যাডভোকেট<br/>...........................</div>' +
            '</div><p><br></p>'
          );
        });
        body.querySelector('#btnCtSaveTpl').addEventListener('click', function () {
          EWE.ui.closeModal();
          saveCurrentAsTemplate();
        });
        body.querySelector('#btnCtBrowseTpls').addEventListener('click', function () {
          EWE.ui.closeModal();
          EWE.app.switchView('templates');
        });
      }
    });
  }

  function saveCurrentAsTemplate() {
    EWE.doc.syncFromDom();
    var doc = EWE.doc.getCurrent();
    EWE.ui.openModal({
      title: '⭐ টেমপ্লেট হিসেবে সংরক্ষণ করুন',
      html:
        '<div class="field-group"><label class="field-label">টেমপ্লেটের নাম</label><input id="tplSaveName" class="form-input" type="text" value="' + (doc.title || 'My Template').replace(/"/g, '&quot;') + '" /></div>' +
        '<div class="field-group"><label class="field-label">ক্যাটাগরি</label>' +
          '<select id="tplSaveCat" class="form-select"><option value="court">Bangladesh Court</option><option value="general">General / Official</option></select>' +
        '</div>',
      buttons: [
        {
          label: 'Save Template',
          className: 'btn btn-primary',
          onClick: function () {
            var name = global.document.getElementById('tplSaveName').value.trim() || 'Custom Template';
            var cat = global.document.getElementById('tplSaveCat').value;
            var tpl = {
              id: 'custom_' + Date.now(),
              isCustom: true,
              category: cat,
              title: name,
              desc: 'আপনার নিজস্ব তৈরি টেমপ্লেট',
              paper: doc.pageSetup.paper,
              pageSetup: JSON.parse(JSON.stringify(doc.pageSetup)),
              html: doc.contentHtml
            };
            EWE.storage.saveCustomTemplate(tpl).then(function () {
              EWE.ui.closeModal();
              EWE.ui.showToast('টেমপ্লেট সেভ হয়েছে: ' + name);
            });
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function useTemplate(tpl) {
    var doc = EWE.doc.createDefaultDocument({
      title: tpl.title,
      paper: tpl.paper || 'a4',
      court: !!(tpl.court && tpl.court.enabled),
      contentHtml: tpl.html || '<p><br></p>'
    });
    if (tpl.pageSetup) {
      doc.pageSetup = JSON.parse(JSON.stringify(tpl.pageSetup));
    } else if (tpl.court) {
      doc.pageSetup.court = Object.assign({}, doc.pageSetup.court, tpl.court);
    }
    EWE.app.openDocumentInEditor(doc);
    EWE.storage.saveDocument(doc);
    if (doc.pageSetup.court && doc.pageSetup.court.enabled) {
      EWE.pagination.setMode('print');
    }
  }

  function renderTemplatesHub() {
    var grid = global.document.getElementById('templatesGrid');
    if (!grid) return;

    EWE.storage.listCustomTemplates().then(function (customList) {
      var all = BUILTIN_TEMPLATES.concat(customList || []);
      var filtered = all.filter(function (t) {
        if (currentCategory === 'all') return true;
        if (currentCategory === 'custom') return !!t.isCustom;
        return t.category === currentCategory;
      });

      grid.innerHTML = '';
      if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-hint">এই ক্যাটাগরিতে এখনো কোনো টেমপ্লেট নেই।</div>';
        return;
      }

      filtered.forEach(function (tpl) {
        var card = global.document.createElement('div');
        card.className = 'template-card';
        card.innerHTML =
          '<div>' +
            '<h4>' + (tpl.category === 'court' ? '⚖️ ' : '📄 ') + tpl.title + '</h4>' +
            '<p>' + (tpl.desc || '') + '</p>' +
          '</div>' +
          '<div style="display:flex;gap:6px;margin-top:6px;">' +
            '<button type="button" class="btn btn-primary btn-sm btn-use-tpl">Use Template</button>' +
            (tpl.isCustom ? '<button type="button" class="btn btn-sm btn-danger-soft btn-del-tpl">Delete</button>' : '') +
          '</div>';
        card.querySelector('.btn-use-tpl').addEventListener('click', function () {
          useTemplate(tpl);
        });
        var delBtn = card.querySelector('.btn-del-tpl');
        if (delBtn) {
          delBtn.addEventListener('click', function () {
            EWE.storage.deleteCustomTemplate(tpl.id).then(renderTemplatesHub);
          });
        }
        grid.appendChild(card);
      });
    });
  }

  function init() {
    var ctBtn = global.document.getElementById('btnOpenCourtTools');
    if (ctBtn) ctBtn.addEventListener('click', openCourtToolsModal);

    var tabs = global.document.getElementById('templateFilterTabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tcat]');
        if (!b) return;
        currentCategory = b.dataset.tcat;
        tabs.querySelectorAll('.folder-tab').forEach(function (t) {
          t.classList.toggle('active', t === b);
        });
        renderTemplatesHub();
      });
    }
  }

  EWE.court = {
    init: init,
    openCourtToolsModal: openCourtToolsModal,
    saveCurrentAsTemplate: saveCurrentAsTemplate,
    renderTemplatesHub: renderTemplatesHub
  };
})(window);
