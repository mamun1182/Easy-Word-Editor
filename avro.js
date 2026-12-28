/* ==========================================================================
   EASY WORD EDITOR - Built-in Avro Phonetic Engine & Digit Converter
   Shared Namespace: window.EWE.avro (also exposed as window.AvroPhonetic)
   ========================================================================== */
(function (global) {
  'use strict';

  var EWE = (global.EWE = global.EWE || {});

  var VOWELS = {
    a: { indep: 'আ', dep: 'া' },
    A: { indep: 'আ', dep: 'া' },
    i: { indep: 'ই', dep: 'ি' },
    I: { indep: 'ঈ', dep: 'ী' },
    u: { indep: 'উ', dep: 'ু' },
    U: { indep: 'ঊ', dep: 'ূ' },
    e: { indep: 'এ', dep: 'ে' },
    E: { indep: 'এ', dep: 'ে' },
    o: { indep: 'অ', dep: '' },
    O: { indep: 'ও', dep: 'ো' },
    oi: { indep: 'ঐ', dep: 'ৈ' },
    OI: { indep: 'ঐ', dep: 'ৈ' },
    ou: { indep: 'ঔ', dep: 'ৌ' },
    OU: { indep: 'ঔ', dep: 'ৌ' },
    oo: { indep: 'ও', dep: 'ো' },
    rri: { indep: 'ঋ', dep: 'ৃ' }
  };

  var CONSONANTS = {
    b: 'ব',
    bh: 'ভ',
    B: 'ব',
    c: 'চ',
    ch: 'চ',
    chh: 'ছ',
    C: 'ছ',
    d: 'দ',
    dh: 'ধ',
    D: 'ড',
    Dh: 'ঢ',
    f: 'ফ',
    ph: 'ফ',
    F: 'ফ',
    g: 'গ',
    gh: 'ঘ',
    G: 'গ',
    h: 'হ',
    H: 'হ',
    j: 'জ',
    jh: 'ঝ',
    J: 'জ',
    k: 'ক',
    kh: 'খ',
    K: 'ক',
    l: 'ল',
    L: 'ল',
    m: 'ম',
    M: 'ম',
    n: 'ন',
    N: 'ণ',
    Ng: 'ঙ',
    NG: 'ঞ',
    p: 'প',
    P: 'প',
    q: 'ক',
    Q: 'ক',
    r: 'র',
    R: 'ড়',
    Rh: 'ঢ়',
    s: 'স',
    sh: 'শ',
    Sh: 'ষ',
    S: 'ষ',
    t: 'ত',
    th: 'থ',
    T: 'ট',
    Th: 'ঠ',
    v: 'ভ',
    V: 'ভ',
    w: 'ও',
    W: 'ও',
    x: 'ক্স',
    X: 'ক্স',
    y: 'য়',
    Y: 'য',
    z: 'য',
    Z: 'য'
  };

  var SPECIAL_CLUSTERS = {
    kSh: 'ক্ষ',
    kkh: 'ক্ষ',
    jng: 'জ্ঞ',
    gya: 'জ্ঞা',
    gy: 'জ্ঞ',
    ngk: 'ঙ্ক',
    ngg: 'ঙ্গ',
    nch: 'ঞ্চ',
    nj: 'ঞ্জ',
    nd: 'ন্দ',
    nt: 'ন্ত',
    nT: 'ণ্ট',
    nD: 'ণ্ড',
    mp: 'ম্প',
    mb: 'ম্ব',
    st: 'স্ত',
    sth: 'স্থ',
    sk: 'স্ক',
    sp: 'স্প',
    sm: 'স্ম',
    shch: 'শ্চ',
    ShT: 'ষ্ট',
    ShTh: 'ষ্ঠ',
    ShN: 'ষ্ণ',
    Shp: 'ষ্প',
    hm: 'হ্ম',
    hn: 'হ্ন'
  };

  var CONSONANT_KEYS = Object.keys(CONSONANTS).sort(function (a, b) {
    return b.length - a.length;
  });

  var VOWEL_KEYS = Object.keys(VOWELS).sort(function (a, b) {
    return b.length - a.length;
  });

  var CLUSTER_KEYS = Object.keys(SPECIAL_CLUSTERS).sort(function (a, b) {
    return b.length - a.length;
  });

  var BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  var EN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  function toBanglaDigits(input) {
    if (input === null || input === undefined) return '';
    return String(input).replace(/[0-9]/g, function (d) {
      return BN_DIGITS[Number(d)];
    });
  }

  function toEnglishDigits(input) {
    if (input === null || input === undefined) return '';
    return String(input).replace(/[০-৯]/g, function (d) {
      var idx = BN_DIGITS.indexOf(d);
      return idx >= 0 ? EN_DIGITS[idx] : d;
    });
  }

  function isVowelChar(ch) {
    return 'aAiIuUeEoO'.indexOf(ch) !== -1;
  }

  function isConsonantStart(str, idx) {
    for (var i = 0; i < CONSONANT_KEYS.length; i++) {
      var k = CONSONANT_KEYS[i];
      if (str.substr(idx, k.length) === k) return true;
    }
    return false;
  }

  function parse(input, options) {
    if (!input) return '';
    var opts = options || {};
    var convertDigits = opts.digits !== false;
    var convertDari = opts.dari !== false;

    var src = String(input);
    var out = '';
    var i = 0;
    var len = src.length;
    var prevWasConsonant = false;

    while (i < len) {
      var ch = src[i];

      // Explicit Khanda Ta: t`
      if (src.substr(i, 2) === 't`') {
        out += 'ৎ';
        i += 2;
        prevWasConsonant = false;
        continue;
      }

      // Explicit Hasanta: ,,
      if (src.substr(i, 2) === ',,') {
        out += '্';
        i += 2;
        prevWasConsonant = false;
        continue;
      }

      // Explicit zero-width joiner / breaker: `
      if (ch === '`') {
        i += 1;
        prevWasConsonant = false;
        continue;
      }

      // Chandrabindu
      if (ch === '^') {
        out += 'ঁ';
        i += 1;
        prevWasConsonant = false;
        continue;
      }

      // Visarga (keep colon if followed by hyphen or space/digit)
      if (ch === ':') {
        var nextCh = src[i + 1] || '';
        if (nextCh === '-' || nextCh === '/' || nextCh === ' ') {
          out += ':';
        } else {
          out += 'ঃ';
        }
        i += 1;
        prevWasConsonant = false;
        continue;
      }

      // Anusvara: ng (when not followed by g/k vowel cluster)
      if (src.substr(i, 2) === 'ng') {
        var afterNg = src[i + 2] || '';
        if (afterNg !== 'g' && afterNg !== 'k') {
          out += 'ং';
          i += 2;
          prevWasConsonant = false;
          continue;
        }
      }

      // Dari handling (single '.' -> '।', '..' -> '.', '...' -> '...')
      if (ch === '.' && convertDari) {
        if (src.substr(i, 3) === '...') {
          out += '...';
          i += 3;
          prevWasConsonant = false;
          continue;
        }
        if (src.substr(i, 2) === '..') {
          out += '.';
          i += 2;
          prevWasConsonant = false;
          continue;
        }
        var prevChar = i > 0 ? src[i - 1] : '';
        var nxtChar = i + 1 < len ? src[i + 1] : '';
        if (/[0-9]/.test(prevChar) && /[0-9]/.test(nxtChar)) {
          out += '.';
        } else {
          out += '।';
        }
        i += 1;
        prevWasConsonant = false;
        continue;
      }

      // Digits
      if (/[0-9]/.test(ch)) {
        out += convertDigits ? toBanglaDigits(ch) : ch;
        i += 1;
        prevWasConsonant = false;
        continue;
      }

      // Check Special Consonant Clusters (e.g., kSh, kkh, jng, etc.)
      var matchedCluster = null;
      for (var cIdx = 0; cIdx < CLUSTER_KEYS.length; cIdx++) {
        var ck = CLUSTER_KEYS[cIdx];
        if (src.substr(i, ck.length) === ck) {
          matchedCluster = ck;
          break;
        }
      }
      if (matchedCluster) {
        if (prevWasConsonant) {
          out += '্';
        }
        out += SPECIAL_CLUSTERS[matchedCluster];
        i += matchedCluster.length;
        prevWasConsonant = true;
        continue;
      }

      // Check Vowels
      var matchedVowel = null;
      for (var vIdx = 0; vIdx < VOWEL_KEYS.length; vIdx++) {
        var vk = VOWEL_KEYS[vIdx];
        if (src.substr(i, vk.length) === vk) {
          matchedVowel = vk;
          break;
        }
      }
      if (matchedVowel) {
        var vInfo = VOWELS[matchedVowel];
        if (prevWasConsonant) {
          // 'o' after consonant acts as implicit vowel carrier (unless 'oo' or 'O')
          out += vInfo.dep;
        } else {
          out += vInfo.indep;
        }
        i += matchedVowel.length;
        prevWasConsonant = false;
        continue;
      }

      // Check Consonants
      var matchedConsonant = null;
      for (var kIdx = 0; kIdx < CONSONANT_KEYS.length; kIdx++) {
        var key = CONSONANT_KEYS[kIdx];
        if (src.substr(i, key.length) === key) {
          matchedConsonant = key;
          break;
        }
      }
      if (matchedConsonant) {
        var mapped = CONSONANTS[matchedConsonant];

        // Special handling for 'w' as ba-phala after consonant (e.g., swadhin, biswa)
        if ((matchedConsonant === 'w' || matchedConsonant === 'W') && prevWasConsonant) {
          mapped = 'ব';
        }

        // Special handling for 'y' as ja-phala after consonant (e.g., onnyo, byabohar)
        if (matchedConsonant === 'y' && prevWasConsonant) {
          mapped = 'য';
        }

        if (prevWasConsonant) {
          out += '্';
        }
        out += mapped;
        i += matchedConsonant.length;

        // 'x' (ক্স) or 'w' at start can still take a vowel sign cleanly
        prevWasConsonant = true;
        continue;
      }

      // Any other character (spaces, commas, symbols, etc.)
      out += ch;
      i += 1;
      prevWasConsonant = false;
    }

    return out;
  }

  function getSuggestions(word) {
    if (!word) return [];
    var primary = parse(word);
    var list = [primary];

    // Helpful phonetic alternatives for ambiguous Bangla spellings
    var alt1 = primary
      .replace(/শ/g, 'ষ')
      .replace(/স/g, 'শ');
    if (alt1 && list.indexOf(alt1) === -1) list.push(alt1);

    var alt2 = primary
      .replace(/ন/g, 'ণ')
      .replace(/ি/g, 'ী')
      .replace(/ু/g, 'ূ');
    if (alt2 && list.indexOf(alt2) === -1) list.push(alt2);

    var alt3 = primary
      .replace(/জ/g, 'য')
      .replace(/ো/g, '')
      .replace(/ও/g, 'অ');
    if (alt3 && list.indexOf(alt3) === -1) list.push(alt3);

    // Also include raw Roman word as last option (useful for English terms inside Bangla)
    if (list.indexOf(word) === -1) list.push(word);

    return list.slice(0, 5);
  }

  /* ========================================================================
     Live Phonetic Buffer Controller for ContentEditable & Input Fields
     Supports both hardware/OTG keyboards and Android WebView IME events
     ======================================================================== */
  var state = {
    enabled: false,
    autoDigits: true,
    buffer: '',
    selectedIndex: 0,
    onPreviewChange: null
  };

  function isEnabled() {
    return !!state.enabled;
  }

  function setEnabled(flag) {
    state.enabled = !!flag;
    if (!state.enabled) {
      clearBuffer();
    }
    notifyPreview();
  }

  function setAutoDigits(flag) {
    state.autoDigits = !!flag;
  }

  function setPreviewListener(fn) {
    state.onPreviewChange = typeof fn === 'function' ? fn : null;
  }

  function notifyPreview() {
    if (typeof state.onPreviewChange === 'function') {
      var suggestions = state.buffer ? getSuggestions(state.buffer) : [];
      state.onPreviewChange({
        enabled: state.enabled,
        roman: state.buffer,
        bangla: suggestions[state.selectedIndex] || suggestions[0] || '',
        suggestions: suggestions,
        selectedIndex: state.selectedIndex
      });
    }
  }

  function clearBuffer() {
    state.buffer = '';
    state.selectedIndex = 0;
    notifyPreview();
  }

  function getPreviewData() {
    var suggestions = state.buffer ? getSuggestions(state.buffer) : [];
    return {
      enabled: state.enabled,
      roman: state.buffer,
      bangla: suggestions[state.selectedIndex] || suggestions[0] || '',
      suggestions: suggestions,
      selectedIndex: state.selectedIndex
    };
  }

  function selectSuggestion(idx) {
    var suggestions = getSuggestions(state.buffer);
    if (idx >= 0 && idx < suggestions.length) {
      state.selectedIndex = idx;
      notifyPreview();
      return suggestions[idx];
    }
    return '';
  }

  function insertTextAtCaret(text) {
    var active = global.document && global.document.activeElement;
    if (!active) return false;

    if (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') {
      var start = active.selectionStart || 0;
      var end = active.selectionEnd || 0;
      var val = active.value || '';
      active.value = val.slice(0, start) + text + val.slice(end);
      var pos = start + text.length;
      active.selectionStart = active.selectionEnd = pos;
      active.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }

    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.rangeCount === 0) return false;
    var range = sel.getRangeAt(0);
    range.deleteContents();
    var node = global.document.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    active.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function commitBuffer(trailingChar) {
    if (!state.buffer) {
      if (trailingChar) {
        var extra = trailingChar === '.' ? (parse('.', { digits: state.autoDigits })) : trailingChar;
        insertTextAtCaret(extra);
      }
      return '';
    }
    var suggestions = getSuggestions(state.buffer);
    var chosen = suggestions[state.selectedIndex] || parse(state.buffer, { digits: state.autoDigits });
    var suffix = trailingChar || '';
    if (suffix === '.') suffix = '।';
    var finalText = chosen + suffix;
    insertTextAtCaret(finalText);
    clearBuffer();
    return finalText;
  }

  function handleKeyDown(e) {
    if (!state.enabled) return false;
    if (!e || e.ctrlKey || e.metaKey || e.altKey) {
      if (state.buffer && (e.ctrlKey || e.metaKey)) clearBuffer();
      return false;
    }

    var key = e.key;
    if (!key || key === 'Unidentified' || key === 'Process') {
      return false;
    }

    if (key === 'Backspace') {
      if (state.buffer.length > 0) {
        e.preventDefault();
        state.buffer = state.buffer.slice(0, -1);
        state.selectedIndex = 0;
        notifyPreview();
        return true;
      }
      return false;
    }

    if (key === 'Escape') {
      if (state.buffer.length > 0) {
        e.preventDefault();
        clearBuffer();
        return true;
      }
      return false;
    }

    if (key === 'Enter') {
      if (state.buffer.length > 0) {
        e.preventDefault();
        commitBuffer('');
        return false; // let normal enter create new paragraph if needed, or return true if handled
      }
      return false;
    }

    if (key === ' ' || key === 'Spacebar') {
      if (state.buffer.length > 0) {
        e.preventDefault();
        commitBuffer(' ');
        return true;
      }
      return false;
    }

    if (key === 'Tab') {
      if (state.buffer.length > 0) {
        e.preventDefault();
        var s = getSuggestions(state.buffer);
        if (s.length > 1) {
          state.selectedIndex = (state.selectedIndex + 1) % s.length;
          notifyPreview();
        }
        return true;
      }
      return false;
    }

    // Printable Avro phonetic characters
    if (key.length === 1 && /^[A-Za-z0-9`^:,.]$/.test(key)) {
      e.preventDefault();
      state.buffer += key;
      state.selectedIndex = 0;
      notifyPreview();
      return true;
    }

    // Any other punctuation commits current buffer + character
    if (key.length === 1 && state.buffer.length > 0) {
      e.preventDefault();
      commitBuffer(key);
      return true;
    }

    return false;
  }

  function handleSoftInputText(text) {
    if (!state.enabled || !text) return false;
    // Only intercept ASCII Roman/digit characters when built-in Avro is active;
    // native Bangla Unicode from system IME passes straight through untouched.
    if (/^[A-Za-z0-9`^:,.]+$/.test(text)) {
      state.buffer += text;
      state.selectedIndex = 0;
      notifyPreview();
      return true;
    }
    if (text === ' ' && state.buffer.length > 0) {
      commitBuffer(' ');
      return true;
    }
    if (/^[\u0980-\u09FF]+$/.test(text) && state.buffer.length > 0) {
      // User switched to Bangla system keyboard mid-word
      commitBuffer('');
    }
    return false;
  }

  var api = {
    parse: parse,
    toBangla: parse,
    getSuggestions: getSuggestions,
    toBanglaDigits: toBanglaDigits,
    toEnglishDigits: toEnglishDigits,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    setAutoDigits: setAutoDigits,
    setPreviewListener: setPreviewListener,
    getPreviewData: getPreviewData,
    selectSuggestion: selectSuggestion,
    commitBuffer: commitBuffer,
    clearBuffer: clearBuffer,
    handleKeyDown: handleKeyDown,
    handleSoftInputText: handleSoftInputText,
    isVowelChar: isVowelChar,
    isConsonantStart: isConsonantStart
  };

  EWE.avro = api;
  global.AvroPhonetic = api;
})(window);
