// Auto-ported from GramSathi AI number_to_words.js (EN / HI / GU)
  const EN_ONES = [
    "zero","one","two","three","four","five","six","seven","eight","nine",
    "ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"
  ];
  const EN_TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];

  const HI_0_99 = [
    "शून्य","एक","दो","तीन","चार","पाँच","छह","सात","आठ","नौ",
    "दस","ग्यारह","बारह","तेरह","चौदह","पंद्रह","सोलह","सत्रह","अठारह","उन्नीस",
    "बीस","इक्कीस","बाईस","तेईस","चौबीस","पच्चीस","छब्बीस","सत्ताईस","अट्ठाईस","उनतीस",
    "तीस","इकतीस","बत्तीस","तैंतीस","चौंतीस","पैंतीस","छत्तीस","सैंतीस","अड़तीस","उनतालीस",
    "चालीस","इकतालीस","बयालीस","तैंतालीस","चवालीस","पैंतालीस","छियालीस","सैंतालीस","अड़तालीस","उनचास",
    "पचास","इक्यावन","बावन","तिरपन","चौवन","पचपन","छप्पन","सत्तावन","अट्ठावन","उनसठ",
    "साठ","इकसठ","बासठ","तिरसठ","चौंसठ","पैंसठ","छियासठ","सड़सठ","अड़सठ","उनहत्तर",
    "सत्तर","इकहत्तर","बहत्तर","तिहत्तर","चौहत्तर","पचहत्तर","छिहत्तर","सतहत्तर","अठहत्तर","उनासी",
    "अस्सी","इक्यासी","बयासी","तिरासी","चौरासी","पचासी","छियासी","सतासी","अठासी","नवासी",
    "नब्बे","इक्यानवे","बानवे","तिरानवे","चौरानवे","पचानवे","छियानवे","सत्तानवे","अट्ठानवे","निन्यानवे"
  ];

  const GU_0_99 = [
    "શૂન્ય","એક","બે","ત્રણ","ચાર","પાંચ","છ","સાત","આઠ","નવ",
    "દસ","અગિયાર","બાર","તેર","ચૌદ","પંદર","સોળ","સત્તર","અઢાર","ઓગણીસ",
    "વીસ","એકવીસ","બાવીસ","તેવીસ","ચોવીસ","પચ્ચીસ","છવ્વીસ","સત્તાવીસ","અઠ્ઠાવીસ","ઓગણત્રીસ",
    "ત્રીસ","એકત્રીસ","બત્રીસ","તેત્રીસ","ચોત્રીસ","પાંત્રીસ","છત્રીસ","સાડત્રીસ","આડત્રીસ","ઓગણચાલીસ",
    "ચાલીસ","એકતાલીસ","બેતાલીસ","તેતાલીસ","ચુંમાલીસ","પિસ્તાલીસ","છેતાલીસ","સુડતાલીસ","અડતાલીસ","ઓગણપચાસ",
    "પચાસ","એકાવન","બાવન","ત્રેપન","ચોપન","પંચાવન","છપ્પન","સત્તાવન","અઠ્ઠાવન","ઓગણસાઠ",
    "સાઠ","એકસઠ","બાસઠ","ત્રેસઠ","ચોસઠ","પાંસઠ","છાસઠ","સડસઠ","અડસઠ","ઓગણસિત્તેર",
    "સિત્તેર","એકોતેર","બોતેર","તોતેર","ચુમોતેર","પંચોતેર","છોતેર","સિત્તોતેર","ઇઠ્ઠોતેર","ઓગણાએંસી",
    "એંસી","એક્યાસી","બ્યાસી","ત્યાસી","ચોર્યાસી","પંચાસી","છ્યાસી","સત્તાસી","અઠ્યાસી","નેવ્યાસી",
    "નેવું","એકાણું","બાણું","ત્રાણું","ચોરાણું","પંચાણું","છન્નું","સત્તાણું","અઠ્ઠાણું","નવ્વાણું"
  ];

  const DIGITS: Record<string, string[]> = {
    en: EN_ONES.slice(0, 10),
    hi: HI_0_99.slice(0, 10),
    gu: GU_0_99.slice(0, 10)
  };

  const UNITS: Record<string, Record<string, string>> = {
    en: { hundred:"hundred", thousand:"thousand", lakh:"lakh", crore:"crore", point:"point", minus:"minus", rupees:"rupees", rupee:"rupee", percent:"percent", to:"to", per:"per" },
    hi: { hundred:"सौ", thousand:"हज़ार", lakh:"लाख", crore:"करोड़", point:"दशमलव", minus:"ऋण", rupees:"रुपये", rupee:"रुपया", percent:"प्रतिशत", to:"से", per:"प्रति" },
    gu: { hundred:"સો", thousand:"હજાર", lakh:"લાખ", crore:"કરોડ", point:"દશાંશ", minus:"માઈનસ", rupees:"રૂપિયા", rupee:"રૂપિયો", percent:"ટકા", to:"થી", per:"પ્રતિ" }
  };

  export function normalizeDigits(text: string): string {
    const dev = "०१२३४५६७८९";
    const guj = "૦૧૨૩૪૫૬૭૮૯";
    let out = "";
    for (const ch of String(text || "")) {
      const di = dev.indexOf(ch);
      if (di !== -1) { out += di; continue; }
      const gi = guj.indexOf(ch);
      if (gi !== -1) { out += gi; continue; }
      out += ch;
    }
    return out;
  }

  function under100(n: number, lang: string): string {
    if (lang === "hi") return HI_0_99[n] || "";
    if (lang === "gu") return GU_0_99[n] || "";
    if (n < 20) return EN_ONES[n];
    const t = Math.floor(n / 10);
    const r = n % 10;
    return r === 0 ? EN_TENS[t] : EN_TENS[t] + "-" + EN_ONES[r];
  }

  export function intToIndianWords(num: number, lang: string = "en"): string {
    const l = UNITS[lang] ? lang : "en";
    const u = UNITS[l];
    let n = Math.trunc(num);
    if (n === 0) return under100(0, l);
    if (n < 0) return u.minus + " " + intToIndianWords(-n, l);

    const parts: string[] = [];
    const crore = Math.floor(n / 10000000);
    n %= 10000000;
    if (crore > 0) {
      parts.push((crore >= 100 ? intToIndianWords(crore, l) : under100(crore, l)) + " " + u.crore);
    }

    const lakh = Math.floor(n / 100000);
    n %= 100000;
    if (lakh > 0) parts.push(under100(lakh, l) + " " + u.lakh);

    const thousand = Math.floor(n / 1000);
    n %= 1000;
    if (thousand > 0) parts.push(under100(thousand, l) + " " + u.thousand);

    const hundred = Math.floor(n / 100);
    n %= 100;
    if (hundred > 0) parts.push(under100(hundred, l) + " " + u.hundred);

    if (n > 0) parts.push(under100(n, l));
    return parts.join(" ");
  }

  export function numberToWords(value: number | string, lang: string = "en"): string {
    const l = UNITS[lang] ? lang : "en";
    const u = UNITS[l];
    let raw = normalizeDigits(String(value)).replace(/,/g, "").trim();
    if (!raw) return "";
    let neg = false;
    if (raw.startsWith("-")) { neg = true; raw = raw.slice(1); }

    let words = "";
    if (raw.includes(".")) {
      const [intPart, decPart] = raw.split(".", 2);
      const intVal = intPart ? parseInt(intPart, 10) : 0;
      words = intToIndianWords(intVal, l);
      const decTrim = decPart.length > 2 ? decPart.replace(/0+$/, "") : decPart;
      if (decTrim) {
        const dw = decTrim.split("").filter(d => /\d/.test(d)).map(d => DIGITS[l][parseInt(d, 10)]).join(" ");
        words += " " + u.point + " " + dw;
      }
    } else {
      const intVal = /^\d+$/.test(raw) ? parseInt(raw, 10) : 0;
      words = intToIndianWords(intVal, l);
    }
    return neg ? u.minus + " " + words : words;
  }

  export function formatINR(amount: number): string {
    const n = Math.round(Number(amount) || 0);
    const neg = n < 0;
    const s = String(Math.abs(n));
    let res = s;
    if (s.length > 3) {
      const last3 = s.slice(-3);
      let rest = s.slice(0, -3);
      const groups: string[] = [];
      while (rest.length > 2) {
        groups.unshift(rest.slice(-2));
        rest = rest.slice(0, -2);
      }
      if (rest) groups.unshift(rest);
      res = groups.join(",") + "," + last3;
    }
    return neg ? "-₹" + res : "₹" + res;
  }

  export function cleanForSpeech(text: string): string {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[*_`~#>]+/g, " ")
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, " ")
      .replace(/\s*[•▪▸►●■◆]\s*/g, ". ")
      .replace(/\n+/g, ". ")
      .replace(/\.{2,}/g, ".")
      .replace(/\s+/g, " ")
      .trim();
  }

  function expandAbbreviations(text: string, lang: string): string {
    let out = text;
    if (lang === "hi") {
      out = out
        .replace(/\bp\.a\.?\b/gi, "प्रति वर्ष")
        .replace(/\bEMI\b/gi, "किस्त")
        .replace(/\bSWOT\b/gi, "ताकत, कमज़ोरी, अवसर और खतरे")
        .replace(/\bSHG\b/gi, "स्वयं सहायता समूह")
        .replace(/\bAPMC\b/gi, "मंडी")
        .replace(/\bFPO\b/gi, "किसान उत्पादक संगठन")
        .replace(/\bKVK\b/gi, "कृषि विज्ञान केंद्र")
        .replace(/\bFSSAI\b/gi, "फूड लाइसेंस")
        .replace(/\bUPI\b/gi, "यूपीआई")
        .replace(/\bQR\b/gi, "क्यूआर")
        .replace(/\bRO\b/gi, "आरओ")
        .replace(/\bCSC\b/gi, "सीएससी")
        .replace(/\bkm\b/gi, "किलोमीटर")
        .replace(/\bkg\b/gi, "किलो")
        .replace(/\bQ(\d+)\b/g, (_: string, d: string) => "तिमाही " + numberToWords(d, "hi"));
    } else if (lang === "gu") {
      out = out
        .replace(/\bp\.a\.?\b/gi, "વાર્ષિક")
        .replace(/\bEMI\b/gi, "હપ્તો")
        .replace(/\bSWOT\b/gi, "તાકાત, નબળાઈ, તક અને જોખમ")
        .replace(/\bSHG\b/gi, "સ્વસહાય જૂથ")
        .replace(/\bAPMC\b/gi, "માર્કેટ યાર્ડ")
        .replace(/\bFPO\b/gi, "ખેડૂત ઉત્પાદક સંઘ")
        .replace(/\bKVK\b/gi, "કૃષિ વિજ્ઞાન કેન્દ્ર")
        .replace(/\bFSSAI\b/gi, "ફૂડ લાયસન્સ")
        .replace(/\bUPI\b/gi, "યુપીઆઈ")
        .replace(/\bQR\b/gi, "ક્યુઆર")
        .replace(/\bRO\b/gi, "આરઓ")
        .replace(/\bCSC\b/gi, "સીએસસી")
        .replace(/\bkm\b/gi, "કિલોમીટર")
        .replace(/\bkg\b/gi, "કિલો")
        .replace(/\bQ(\d+)\b/g, (_: string, d: string) => "ત્રિમાસિક " + numberToWords(d, "gu"));
    } else {
      out = out
        .replace(/\bp\.a\.?\b/gi, "per year")
        .replace(/\bEMI\b/gi, "E M I")
        .replace(/\bkm\b/gi, "kilometers")
        .replace(/\bkg\b/gi, "kilograms")
        .replace(/\bQ(\d+)\b/g, (_: string, d: string) => "quarter " + numberToWords(d, "en"));
    }
    return out;
  }

  export function prepareForSpeech(text: string, lang: string = "en"): string {
    const l = UNITS[lang] ? lang : "en";
    const u = UNITS[l];
    let t = cleanForSpeech(normalizeDigits(text));

    // 1. Currency ranges: ₹52–₹62 or ₹1.40–₹50 Lakh
    t = t.replace(
      /(?:₹|Rs\.?\s*)\s*([\d,]+(?:\.\d+)?)\s*[–—\-]\s*(?:₹|Rs\.?\s*)?\s*([\d,]+(?:\.\d+)?)\s*(lakhs?|crores?|लाख|करोड़|લાખ|કરોડ)?/gi,
      (_: string, a: string, b: string, scale?: string) => {
        const s = scale ? " " + scale : "";
        return `${numberToWords(a, l)} ${u.to} ${numberToWords(b, l)}${s} ${u.rupees}`;
      }
    );

    // 2. Single currency with scale word: ₹1.40 Lakh
    const scaleMap: Record<string, string> = {
      lakh: u.lakh, lakhs: u.lakh, "लाख": u.lakh, "લાખ": u.lakh,
      crore: u.crore, crores: u.crore, "करोड़": u.crore, "કરોડ": u.crore,
      thousand: u.thousand, "हज़ार": u.thousand, "हजार": u.thousand, "હજાર": u.thousand
    };
    t = t.replace(
      /(?:₹|Rs\.?\s*)\s*([\d,]+(?:\.\d+)?)\s*(lakhs?|crores?|thousand|लाख|करोड़|हज़ार|हजार|લાખ|કરોડ|હજાર)/gi,
      (_: string, num: string, scale: string) => `${numberToWords(num, l)} ${scaleMap[scale.toLowerCase()] || scale} ${u.rupees}`
    );

    // 3. Single currency amount: ₹1,25,000
    t = t.replace(
      /(?:₹|Rs\.?\s*)\s*([\d,]+(?:\.\d+)?)/gi,
      (_: string, num: string) => {
        const clean = num.replace(/,/g, "");
        const isOne = parseFloat(clean) === 1;
        return `${numberToWords(clean, l)} ${isOne ? u.rupee : u.rupees}`;
      }
    );

    // 4. Percentage ranges
    t = t.replace(
      /([\d,]+(?:\.\d+)?)\s*%\s*[–—\-]\s*([\d,]+(?:\.\d+)?)\s*%/g,
      (_: string, a: string, b: string) => `${numberToWords(a, l)} ${u.to} ${numberToWords(b, l)} ${u.percent}`
    );

    // 5. Single percentage
    t = t.replace(
      /([\d,]+(?:\.\d+)?)\s*%/g,
      (_: string, a: string) => `${numberToWords(a, l)} ${u.percent}`
    );

    // 6. Numeric ranges
    t = t.replace(
      /\b([\d,]+(?:\.\d+)?)\s*[–—\-]\s*([\d,]+(?:\.\d+)?)\b/g,
      (_: string, a: string, b: string) => `${numberToWords(a, l)} ${u.to} ${numberToWords(b, l)}`
    );

    // 7. Slash per-units
    const perWords: Record<string, string> = {
      litre: l === "hi" ? "लीटर" : l === "gu" ? "લિટર" : "litre",
      kg: l === "hi" ? "किलो" : l === "gu" ? "કિલો" : "kilogram",
      month: l === "hi" ? "महीना" : l === "gu" ? "મહિને" : "month",
      year: l === "hi" ? "साल" : l === "gu" ? "વર્ષે" : "year",
      cup: l === "hi" ? "कप" : l === "gu" ? "કપ" : "cup",
      egg: l === "hi" ? "अंडा" : l === "gu" ? "ઈંડું" : "egg",
      pack: l === "hi" ? "पैकेट" : l === "gu" ? "પેકેટ" : "pack",
      person: l === "hi" ? "व्यक्ति" : l === "gu" ? "વ્યક્તિ" : "person",
      plant: l === "hi" ? "पौधा" : l === "gu" ? "છોડ" : "plant"
    };
    t = t
      .replace(/\/\s*(?:litre|liter|ltr|L)\b/gi, ` ${u.per} ${perWords.litre}`)
      .replace(/\/\s*kg\b/gi, ` ${u.per} ${perWords.kg}`)
      .replace(/\/\s*month\b/gi, ` ${u.per} ${perWords.month}`)
      .replace(/\/\s*year\b/gi, ` ${u.per} ${perWords.year}`)
      .replace(/\/\s*cup\b/gi, ` ${u.per} ${perWords.cup}`)
      .replace(/\/\s*egg\b/gi, ` ${u.per} ${perWords.egg}`)
      .replace(/\/\s*pack\b/gi, ` ${u.per} ${perWords.pack}`)
      .replace(/\/\s*person\b/gi, ` ${u.per} ${perWords.person}`)
      .replace(/\/\s*plant\b/gi, ` ${u.per} ${perWords.plant}`);

    // 8. Expand abbreviations
    t = expandAbbreviations(t, l);

    // 9. Remaining numbers
    t = t.replace(
      /\b\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\b|\b\d+(?:\.\d+)?\b/g,
      (m: string) => numberToWords(m, l)
    );

    return t.replace(/\s+([,.?!।])/g, "$1").replace(/\s+/g, " ").trim();
  }
