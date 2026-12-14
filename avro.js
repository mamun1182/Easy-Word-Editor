/**
 * বিল্ট-ইন অভ্র ফোনেটিক (Avro Phonetic) বাংলা পার্সার
 */
window.AvroPhonetic = (function () {
  const vowels = {
    rri: { indep: "ঋ", kar: "ৃ" },
    OI:  { indep: "ঐ", kar: "ৈ" },
    OU:  { indep: "ঔ", kar: "ৌ" },
    ee:  { indep: "ঈ", kar: "ী" },
    oo:  { indep: "উ", kar: "ু" },
    a:   { indep: "আ", kar: "া" },
    i:   { indep: "ই", kar: "ি" },
    I:   { indep: "ঈ", kar: "ী" },
    u:   { indep: "উ", kar: "ু" },
    U:   { indep: "ঊ", kar: "ূ" },
    e:   { indep: "এ", kar: "ে" },
    O:   { indep: "ও", kar: "ো" },
    o:   { indep: "অ", kar: "" }
  };

  const consonants = {
    chh: { ch: "ছ", join: true },
    kSh: { ch: "ক্ষ", join: true },
    kkh: { ch: "ক্ষ", join: true },
    Ng:  { ch: "ঙ", join: true },
    NG:  { ch: "ঞ", join: true },
    kh:  { ch: "খ", join: true },
    gh:  { ch: "ঘ", join: true },
    ch:  { ch: "ছ", join: true },
    jh:  { ch: "ঝ", join: true },
    Th:  { ch: "ঠ", join: true },
    Dh:  { ch: "ঢ", join: true },
    th:  { ch: "থ", join: true },
    dh:  { ch: "ধ", join: true },
    ph:  { ch: "ফ", join: true },
    bh:  { ch: "ভ", join: true },
    sh:  { ch: "শ", join: true },
    Sh:  { ch: "ষ", join: true },
    Rh:  { ch: "ঢ়", join: false },
    ng:  { ch: "ং", join: false },
    "t`": { ch: "ৎ", join: false },
    k:   { ch: "ক", join: true },
    g:   { ch: "গ", join: true },
    c:   { ch: "চ", join: true },
    j:   { ch: "জ", join: true },
    T:   { ch: "ট", join: true },
    D:   { ch: "ড", join: true },
    N:   { ch: "ণ", join: true },
    t:   { ch: "ত", join: true },
    d:   { ch: "দ", join: true },
    n:   { ch: "ন", join: true },
    p:   { ch: "প", join: true },
    f:   { ch: "ফ", join: true },
    b:   { ch: "ব", join: true },
    v:   { ch: "ভ", join: true },
    m:   { ch: "ম", join: true },
    z:   { ch: "য", join: true },
    r:   { ch: "র", join: true },
    l:   { ch: "ল", join: true },
    S:   { ch: "শ", join: true },
    s:   { ch: "স", join: true },
    h:   { ch: "হ", join: true },
    R:   { ch: "ড়", join: false },
    Y:   { ch: "য়", join: false },
    ":": { ch: "ঃ", join: false },
    "^": { ch: "ঁ", join: false }
  };

  const digits = {
    "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
    "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯"
  };

  const allTokens = [
    ...Object.keys(vowels),
    ...Object.keys(consonants),
    "rr", ",,", ".`", ".", "y", "Z", "w", "`"
  ].sort((a, b) => b.length - a.length);

  function parse(input) {
    let out = "";
    let i = 0;
    // prev: 'start' | 'vowel' | 'kar' | 'cons' | 'nonjoin' | 'hasanta'
    let prev = "start";

    while (i < input.length) {
      let matched = null;
      for (const tok of allTokens) {
        if (input.startsWith(tok, i)) {
          matched = tok;
          break;
        }
      }

      if (!matched) {
        const ch = input[i];
        if (digits[ch]) {
          out += digits[ch];
        } else {
          out += ch;
        }
        prev = "start";
        i++;
        continue;
      }

      if (matched === "`") {
        prev = "vowel";
        i += 1;
        continue;
      }

      if (matched === ".`") {
        out += ".";
        prev = "start";
        i += 2;
        continue;
      }

      if (matched === ".") {
        out += "।";
        prev = "start";
        i += 1;
        continue;
      }

      if (matched === ",,") {
        out += "্";
        prev = "hasanta";
        i += 2;
        continue;
      }

      if (matched === "rr") {
        out += "র্";
        prev = "hasanta";
        i += 2;
        continue;
      }

      // য-ফলা বা য়
      if (matched === "y" || matched === "Z") {
        if (prev === "cons") {
          out += "্য";
          prev = "cons";
        } else {
          out += matched === "Z" ? "য" : "য়";
          prev = matched === "Z" ? "cons" : "nonjoin";
        }
        i += 1;
        continue;
      }

      // ব-ফলা বা ও
      if (matched === "w") {
        if (prev === "cons") {
          out += "্ব";
          prev = "cons";
        } else {
          out += "ও";
          prev = "vowel";
        }
        i += 1;
        continue;
      }

      // স্বরবর্ণ ও কার
      if (vowels[matched]) {
        const v = vowels[matched];
        if (prev === "cons") {
          out += v.kar;
          prev = v.kar === "" ? "vowel" : "kar";
        } else {
          out += v.indep;
          prev = "vowel";
        }
        i += matched.length;
        continue;
      }

      // ব্যঞ্জনবর্ণ ও যুক্তবর্ণ
      if (consonants[matched]) {
        const c = consonants[matched];
        if (prev === "cons" && c.join && matched !== "^" && matched !== ":" && matched !== "ng") {
          out += "্" + c.ch;
        } else {
          out += c.ch;
        }
        prev = c.join ? "cons" : "nonjoin";
        i += matched.length;
        continue;
      }

      i++;
    }
    return out;
  }

  return { parse };
})();
