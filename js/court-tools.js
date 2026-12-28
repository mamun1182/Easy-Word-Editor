/* ==========================================================================
   EASY WORD EDITOR - Stamp Paper Gap, Templates Hub & Custom Templates
   Shared Namespace: window.EWE.court
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var state = {
    filterCat: 'all'
  };

  var BUILTIN_TEMPLATES = [
    {
      id: 'tpl_stamp_affidavit',
      category: 'court',
      title: 'স্ট্যাম্প হলফনামা (Stamp Affidavit)',
      desc: '৯৫ মিমি স্ট্যাম্প ফাঁকা জায়গাসহ হলফনামার সম্পাদনাযোগ্য নমুনা',
      paper: 'stamp',
      stampGapMm: 95,
      html:
        '<h2 style="text-align:center;"><u>হলফনামা</u></h2>' +
        '<p>আমি ................................................, পিতা/স্বামী: ................................................, সাং: ................................................, থানা: ................................................, জেলা: ................................................, জাতীয়তা: বাংলাদেশি, ধর্ম: ইসলাম/অন্যান্য, বয়স: ........ বছর, পেশা: ....................।</p>' +
        '<p>এতদ্বারা সজ্ঞানে ও সুস্থ মস্তিষ্কে প্রতিজ্ঞাপূর্বক ঘোষণা ও হলফপূর্বক বিবৃতি প্রদান করিতেছি যে—</p>' +
        '<p>১। আমি উপরোল্লিখিত ঠিকানার একজন স্থায়ী বাসিন্দা এবং বাংলাদেশের নাগরিক।</p>' +
        '<p>২। [এখানে আপনার মূল বক্তব্য লিখুন...]</p>' +
        '<p>৩। অত্র হলফনামায় বর্ণিত যাবতীয় তথ্য আমার জ্ঞান ও বিশ্বাসমতে সত্য ও সঠিক।</p>' +
        '<p><br></p>' +
        '<p style="text-align:right;">হলফকারীর স্বাক্ষর<br/>তারিখ: ....................</p>'
    },
    {
      id: 'tpl_petition_bn',
      category: 'court',
      title: 'আবেদনপত্র (Petition Format)',
      desc: 'আদালত/দপ্তরের সাধারণ আবেদনপত্রের সম্পাদনাযোগ্য নমুনা',
      paper: 'legal',
      stampGapMm: 0,
      html:
        '<p style="text-align:center;"><b>মোকাম বিজ্ঞ ........................................ আদালত, ....................</b></p>' +
        '<p style="text-align:center;">সূত্র: .................... মামলা নং ........ / ২০২..</p>' +
        '<p>.................................................. — বাদী / আবেদনকারী</p>' +
        '<p style="text-align:center;">— বনাম —</p>' +
        '<p>.................................................. — বিবাদী / প্রতিপক্ষ</p>' +
        '<p><br></p>' +
        '<p><b>বিষয়: ........................................................................ আবেদন।</b></p>' +
        '<p>মহোদয়,</p>' +
        '<p>বিনীত নিবেদন এই যে, ........................................................................</p>' +
        '<p>অতএব, মহোদয় সমীপে বিনীত প্রার্থনা এই যে, ন্যায়বিচারের স্বার্থে উপরোক্ত আবেদনটি মঞ্জুর করিতে মর্জি হয়।</p>' +
        '<p><br></p>' +
        '<p style="text-align:right;">বিনীত নিবেদক<br/>........................................</p>'
    },
    {
      id: 'tpl_bail_app',
      category: 'court',
      title: 'জামিনের দরখাস্ত (Bail Format)',
      desc: 'জামিনের আবেদনের সম্পাদনাযোগ্য খসড়া কাঠামো',
      paper: 'legal',
      stampGapMm: 0,
      html:
        '<p style="text-align:center;"><b>মোকাম বিজ্ঞ ............................ আদালত</b></p>' +
        '<p style="text-align:center;">মামলা নং: ............................ | ধারা: ............................</p>' +
        '<p>আসামি / দরখাস্তকারী: ................................................</p>' +
        '<p>পক্ষে: ................................................</p>' +
        '<p><br></p>' +
        '<p><b>বিষয়: জামিনের প্রার্থনায় আবেদন।</b></p>' +
        '<p>১। দরখাস্তকারী অত্র মামলার একজন নিরীহ ও আইন মান্যকারী নাগরিক।</p>' +
        '<p>২। [কারণ ও যুক্তিসমূহ লিখুন...]</p>' +
        '<p>৩। জামিন পাইলে পলাতক হইবেন না এবং আদালতের ধার্য তারিখে নিয়মিত হাজির থাকিবেন।</p>' +
        '<p><br></p>' +
        '<p style="text-align:right;">দরখাস্তকারীর পক্ষে<br/>অ্যাডভোকেট</p>'
    },
    {
      id: 'tpl_official_letter',
      category: 'general',
      title: 'অফিসিয়াল আবেদনপত্র (Official Application)',
      desc: 'স্কুল, কলেজ বা অফিসের দরখাস্তের স্ট্যান্ডার্ড ফরম্যাট',
      paper: 'a4',
      stampGapMm: 0,
      html:
        '<p style="text-align:right;">তারিখ: ....................</p>' +
        '<p>বরাবর,<br/>........................................<br/>........................................</p>' +
        '<p><b>বিষয়: ................................................................ সম্পর্কে আবেদন।</b></p>' +
        '<p>জনাব,</p>' +
        '<p>যথাবিহিত সম্মানপূর্বক বিনীত নিবেদন এই যে, ........................................................................</p>' +
        '<p>অতএব, মহোদয় সমীপে আকুল আবেদন এই যে, আমার বিষয়টি সদয় বিবেচনা করিয়া বাধিত করিবেন।</p>' +
        '<p><br></p>' +
        '<p>বিনীত নিবেদক,<br/>নাম: ............................<br/>পদবি/পরিচয়: ............................<br/>মোবাইল: ............................</p>'
    },
    {
      id: 'tpl_two_party_agreement',
      category: 'general',
      title: 'চুক্তিপত্র (Agreement Format)',
      desc: 'দুই পক্ষের চুক্তিপত্র ও সাক্ষীর স্বাক্ষরের ঘর',
      paper: 'stamp',
      stampGapMm: 95,
      html:
        '<h2 style="text-align:center;"><u>চুক্তিপত্র / অঙ্গীকারনামা</u></h2>' +
        '<p>১ম পক্ষ: ................................................, পিতা: ................................................, সাং: ................................................।</p>' +
        '<p>২য় পক্ষ: ................................................, পিতা: ................................................, সাং: ................................................।</p>' +
        '<p>অদ্য .................... তারিখে উভয় পক্ষ সজ্ঞানে নিম্নোক্ত শর্তাবলিতে আবদ্ধ হইলাম:</p>' +
        '<p>১। ................................................</p>' +
        '<p>২। ................................................</p>' +
        '<p><br></p>' +
        '<table style="width:100%;border-collapse:collapse;"><tr><td style="border:none;width:50%;">১ম পক্ষের স্বাক্ষর:<br/><br/>....................</td><td style="border:none;width:50%;text-align:right;">২য় পক্ষের স্বাক্ষর:<br/><br/>....................</td></tr></table>'
    }
  ];

  function openStampSetupModal() {
    var doc = EWE.doc.getCurrent();
    var ps = doc.pageSetup;
    var curGap = (ps.stampGapMm !== undefined) ? ps.stampGapMm : 0;

    EWE.ui.openModal({
      title: '📜 স্ট্যাম্প পেপার মাপ (Stamp Gap)',
      html:
        '<p class="muted-note">নন-জুডিশিয়াল বা কার্ট্রিজ স্ট্যাম্পের উপরের ছাপানো অংশের জন্য ফাঁকা জায়গা নির্ধারণ করুন:</p>' +
        '<div class="modal-grid-2">' +
          '<button class="btn btn-sm stp-pre" data-mm="95" type="button">নন-জুডিশিয়াল (95 mm)</button>' +
          '<button class="btn btn-sm stp-pre" data-mm="102" type="button">বড় স্ট্যাম্প (102 mm)</button>' +
          '<button class="btn btn-sm stp-pre" data-mm="76" type="button">কার্ট্রিজ পেপার (76 mm)</button>' +
          '<button class="btn btn-sm stp-pre" data-mm="0" type="button">বন্ধ করুন (0 mm)</button>' +
        '</div>' +
        '<div class="field-group" style="margin-top:6px;">' +
          '<label class="field-label">কাস্টম ফাঁকা জায়গা: <strong id="stpValLbl">' + curGap + ' mm</strong></label>' +
          '<input id="stpRange" type="range" min="0" max="150" value="' + curGap + '" />' +
          '<input id="stpNum" class="form-input" type="number" min="0" max="170" value="' + curGap + '" />' +
        '</div>' +
        '<label class="checkbox-inline"><input id="stpSetLegal" type="checkbox"' + (ps.paper === 'legal' ? ' checked' : '') + ' /> Legal পেজ সাইজ সেট করুন</label>',
      buttons: [
        {
          label: 'Apply',
          className: 'btn btn-primary',
          onClick: function () {
            var mm = Math.max(0, Math.min(170, Number(global.document.getElementById('stpNum').value) || 0));
            ps.stampGapMm = mm;
            if (mm > 0 && global.document.getElementById('stpSetLegal').checked) {
              ps.paper = 'legal';
              ps.widthMm = 215.9;
              ps.heightMm = 355.6;
            }
            EWE.ui.closeModal();
            EWE.doc.markDirty('Stamp Gap');
            if (EWE.pagination.getMode() !== 'print') EWE.pagination.setMode('print');
            else EWE.pagination.renderDocument(false);
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ],
      onMount: function (body) {
        var rng = body.querySelector('#stpRange');
        var num = body.querySelector('#stpNum');
        var lbl = body.querySelector('#stpValLbl');
        var sync = function (v) {
          var val = Math.max(0, Math.min(170, Number(v) || 0));
          rng.value = Math.min(150, val);
          num.value = val;
          lbl.textContent = val + ' mm';
        };
        rng.addEventListener('input', function () { sync(rng.value); });
        num.addEventListener('input', function () { sync(num.value); });
        body.querySelectorAll('.stp-pre').forEach(function (b) {
          b.addEventListener('click', function () { sync(b.dataset.mm); });
        });
      }
    });
  }

  function applyTemplate(tpl) {
    var doc = EWE.doc.createDefaultDocument({
      title: tpl.title || 'New Template Document',
      paper: tpl.paper || 'a4',
      stampGapMm: tpl.stampGapMm || 0,
      contentHtml: tpl.html || '<p><br></p>',
      defaultFont: EWE.app.getSettings().defaultFont
    });
    if (tpl.pageSetup) {
      doc.pageSetup = Object.assign({}, doc.pageSetup, JSON.parse(JSON.stringify(tpl.pageSetup)));
    }
    EWE.app.openDocumentInEditor(doc);
    EWE.storage.saveDocument(doc);
  }

  function saveCurrentAsTemplate() {
    EWE.doc.syncFromDom();
    var doc = EWE.doc.getCurrent();
    EWE.ui.openModal({
      title: '⭐ টেমপ্লেট হিসেবে সংরক্ষণ করুন',
      html:
        '<div class="field-group"><label class="field-label">টেমপ্লেটের নাম</label><input id="tplSaveTitle" class="form-input" type="text" value="' + (doc.title || 'My Template').replace(/"/g, '&quot;') + '" /></div>' +
        '<div class="field-group"><label class="field-label">বিবরণ (ঐচ্ছিক)</label><input id="tplSaveDesc" class="form-input" type="text" value="আমার সংরক্ষিত নিজস্ব ফরম্যাট" /></div>',
      buttons: [
        {
          label: 'Save Template',
          className: 'btn btn-primary',
          onClick: function () {
            var title = global.document.getElementById('tplSaveTitle').value.trim() || 'My Template';
            var desc = global.document.getElementById('tplSaveDesc').value.trim() || 'Custom Template';
            var tpl = {
              id: 'custom_tpl_' + Date.now().toString(36),
              category: 'custom',
              title: title,
              desc: desc,
              paper: doc.pageSetup.paper || 'a4',
              stampGapMm: doc.pageSetup.stampGapMm || 0,
              pageSetup: JSON.parse(JSON.stringify(doc.pageSetup)),
              html: doc.contentHtml
            };
            EWE.storage.saveCustomTemplate(tpl).then(function () {
              EWE.ui.closeModal();
              EWE.ui.showToast('টেমপ্লেট সেভ হয়েছে!');
            });
          }
        },
        { label: 'Cancel', className: 'btn', onClick: EWE.ui.closeModal }
      ]
    });
  }

  function renderTemplatesHub() {
    var grid = global.document.getElementById('templatesGrid');
    if (!grid) return;

    EWE.storage.listCustomTemplates().then(function (customs) {
      var all = BUILTIN_TEMPLATES.concat(customs || []);
      var filtered = all.filter(function (t) {
        return state.filterCat === 'all' || t.category === state.filterCat;
      });

      if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-hint">এই ক্যাটাগরিতে কোনো টেমপ্লেট নেই।</div>';
        return;
      }

      grid.innerHTML = '';
      filtered.forEach(function (tpl) {
        var card = global.document.createElement('div');
        card.className = 'template-card';
        var isCustom = tpl.category === 'custom';
        card.innerHTML =
          '<div>' +
            '<h4>' + (isCustom ? '⭐ ' : '📄 ') + tpl.title + '</h4>' +
            '<p>' + (tpl.desc || '') + '</p>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button class="btn btn-sm btn-primary btn-use-tpl" type="button">Use Template</button>' +
            (isCustom ? '<button class="btn btn-sm btn-danger-soft btn-del-tpl" type="button">Delete</button>' : '') +
          '</div>';

        card.querySelector('.btn-use-tpl').addEventListener('click', function () {
          applyTemplate(tpl);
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
    var byId = function (id) { return global.document.getElementById(id); };
    var stampBtn = byId('btnOpenCourtTools');
    if (stampBtn) stampBtn.addEventListener('click', openStampSetupModal);

    var filterTabs = byId('templateFilterTabs');
    if (filterTabs) {
      filterTabs.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-tcat]');
        if (!btn) return;
        state.filterCat = btn.dataset.tcat;
        filterTabs.querySelectorAll('.folder-tab').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderTemplatesHub();
      });
    }
  }

  EWE.court = {
    init: init,
    openStampSetupModal: openStampSetupModal,
    saveCurrentAsTemplate: saveCurrentAsTemplate,
    renderTemplatesHub: renderTemplatesHub
  };
})(window);
