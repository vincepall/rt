"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const rootDir = path.resolve(__dirname, "..");
const assistantPath = path.join(rootDir, "rt-assistant.js");

function maakDomStub() {
  const makeNode = (id = "") => ({
    id,
    tagName: id === "rt-ai-input" ? "TEXTAREA" : "DIV",
    style: {
      setProperty: () => {},
      removeProperty: () => {},
    },
    dataset: {},
    value: "",
    innerHTML: "",
    textContent: "",
    scrollTop: 0,
    scrollHeight: 420,
    clientHeight: 200,
    classList: {
      _set: new Set(),
      add(...cls) { cls.forEach((c) => this._set.add(c)); },
      remove(...cls) { cls.forEach((c) => this._set.delete(c)); },
      toggle(c, f) {
        if (typeof f === "boolean") {
          if (f) this._set.add(c);
          else this._set.delete(c);
        } else if (this._set.has(c)) this._set.delete(c);
        else this._set.add(c);
      },
      contains(c) { return this._set.has(c); },
    },
    setAttribute: () => {},
    getAttribute: () => null,
    appendChild: () => {},
    addEventListener: () => {},
    contains: () => false,
    querySelector: () => null,
    querySelectorAll(sel) {
      if (sel === ".rt-ai-history-entry") {
        const html = String(elMap["rt-ai-response"].innerHTML || "");
        const matches = html.match(/class="rt-ai-history-entry[^"]*"/g) || [];
        return matches.map((_, i) => ({ offsetTop: i * 120, offsetHeight: 110 }));
      }
      return [];
    },
    focus: () => {},
    blur: () => {},
    remove: () => {},
  });

  const elMap = {
    "rt-ai-response": makeNode("rt-ai-response"),
    "rt-ai-transcript": makeNode("rt-ai-transcript"),
    "rt-ai-memory-bar": makeNode("rt-ai-memory-bar"),
    "rt-ai-input": makeNode("rt-ai-input"),
  };

  const head = makeNode("head");
  const body = makeNode("body");

  return {
    elMap,
    document: {
      readyState: "complete",
      head,
      body,
      documentElement: makeNode("html"),
      activeElement: null,
      addEventListener: () => {},
      createElement: (tag) => makeNode(tag),
      getElementById: (id) => elMap[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
  };
}

function laadRtAssistant() {
  const src = fs.readFileSync(assistantPath, "utf8");
  const { elMap, document } = maakDomStub();
  const context = {
    window: {},
    document,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: { userAgent: "node" },
    fetch: async () => ({ ok: false, text: async () => "" }),
    console,
    Math,
    Date,
    Set,
    Map,
    RegExp,
    Error,
    JSON,
    parseFloat,
    parseInt,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 0,
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => {
      if (typeof fn === "function") fn();
      return 0;
    },
  };
  context.window = context;
  context.globalThis = context;
  vm.runInNewContext(src, context, { filename: "rt-assistant.js" });
  return { RT: context.RtAssistant, elMap, context };
}

(async () => {
  const { RT, elMap, context } = laadRtAssistant();
  await RT.laadBronnenCsv(true);

  let passed = 0;
  let failed = 0;
  function assert(naam, ok, detail = "") {
    if (ok) {
      passed++;
    } else {
      failed++;
      console.error(`FAIL | ${naam}${detail ? " => " + detail : ""}`);
    }
  }

  const norm = (s) => RT.herstelVakjargon(RT.corrigeerSpraakTekst(s));
  const stripTags = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  // 1. Spraak & Vakjargon Normalisatie
  const spraakCases = [
    ["zes duimig van 3 tik", /diameter 168\.3.*3 dik/i],
    ["4 duimelot wand 6", /diameter 114\.3 wand 6/i],
    ["on striem opname draatje", /onstream.*draadje/i],
    ["beeld kwalitijd draatjes b k i", /beeldkwaliteit draadjes BKI/i],
    ["kwadraat wet focus wissel", /kwadratenwet focusverandering/i],
    ["dosis tempel met kobold", /dosistempo.*Co-60/i],
    ["iridium 192 afscherming met wolf ram", /Ir-192.*wolfraam/i],
    ["balteau seram onstream t a", /Balteau Ceram \(2\.5 mm\) onstream klasse TA/i],
    ["300 café rond straler", /300 kV Balteau Rondstraler \(5 mm\)/i],
    ["Lasprieten", /^lasbreedte$/i],
    ["Driedijk", /^3 dik$/i],
    ["hoe groot moeten afstapping zijn als ik een 30 creeridium gebruik", /hoe groot moet de afzetting zijn.*30 curie Ir-192/i],
    ["Hoeveel lood heb ik nodig om een afzetting van 10 meter te maken met een 30-gerie selenium bron", /afzetting van 10 meter.*30 curie selenium/i],
    ["voorkeurs van 400 mm", /^focus van 400 mm$/i],
    ["Achtung", /^diameter 219\.1$/i],
    ["Wat is de wandelijke van een 8e schedule 10s", /wanddikte van een diameter 219\.1 schedule 10s/i],
    ["Vierduino scheelt 10s", /^diameter 114\.3 schedule 10s$/i],
    ["wat is de wanddikte van een 8 duiker schedule 10s", /wanddikte van een diameter 219\.1 schedule 10s/i],
    ["single wall single image", /\bSWSI\b/],
    ["enkel wand enkel beeld", /\bSWSI\b/],
    ["double wall single image", /\bDWSI\b/],
    ["dubbel wand enkel beeld", /\bDWSI\b/],
    ["double wall double image", /\bDWDI\b/],
    ["dubbel wand dubbel beeld", /\bDWDI\b/],
    ["film focus distance", /\bFFD\b/],
    ["object to film distance", /\bOFD\b/],
    ["source to object distance", /\bSOD\b/],
    ["source to detector distance", /\bSDD\b/],
    ["image quality indicator", /\bIQI BKI\b/],
    ["half value layer van lood", /halveringsdikte hvl van lood/i],
    ["geometric unsharpness", /geometrische onscherpte Ug/i],
    ["maximum wall thickness 12 mm", /Wmax 12 mm/i],
    ["DN150 van schedule XXS", /diameter 168\.3 van schedule xxs/i],
    ["Yxlon 300 en Smart EVO", /Yxlon 300 \(3 mm\) en Smart EVO \(1 mm\)/i],
    ["staarste selenium", /\bsterkste selenium\b/i],
    ["de stagische selenium", /\bsterkste selenium\b/i],
    ["achterma", /\bdiameter 219\.1\b/i],
    ["een achterma van 6 dik", /diameter 219\.1.*6 dik/i],
    ["achterman schedule 40", /diameter 219\.1.*schedule 40/i],
    ["zestuimer van 8 dik", /diameter 168\.3.*8 dik/i],
    ["vijftuimer schedule 40", /diameter 141\.3.*schedule 40/i],
    ["vierduino van 6 dik", /diameter 114\.3.*6 dik/i],
    ["dertigcurie selenium", /30 curie selenium/i],
    [
      "Ik heb een staling steeds van 1 minuut en Sword 1.5 hoe ga krijg ik zwart in 2.5",
      /stralingstijd van 1 minuut en zwarting 1\.5 hoe krijg ik zwarting 2\.5/i,
    ],
    [
      "extra 1 minuut en heb swording 1.5 Hoe krijg ik zwart in 2.5",
      /ik straal 1 minuut en heb zwarting 1\.5 hoe krijg ik zwarting 2\.5/i,
    ],
    ["van drietig", /^van 3 dik$/i],
    ["Hoe dik is een teamd want ik ga zo 40", /hoe dik is een diameter 273 van schedule 40/i],
    ["Hoe dik is een 10-dij mag van schedule 40", /hoe dik is een diameter 273 van schedule 40/i],
    ["een 4d humor", /^een diameter 114\.3$/i],
    ["een 4 dik humor", /^een diameter 114\.3$/i],
    ["vier humor van 6 dik", /diameter 114\.3 van 6 dik/i],
    ["minimale voorkeur op een 6 duimer", /minimale focus op een diameter 168\.3/i],
    ["film voorkeur afstand en veel type", /FFD en film(?:type|kwaliteit)/i],
    ["welke BKI houder voor wee 13", /welke BKI houder voor W13/i],
    ["verdeel een langstraat met 10 bij 48", /verdeel een langsnaad met 10x48/i],
    ["chemische onscherpte en los compensatie", /geometrische onscherpte Ug en lascompensatie/i],
    ["tweede man", /^diameter 60\.3$/i],
    ["op een vierde man van 6 dik", /op een diameter 114\.3 van 6 dik/i],
    ["zesde maar schedule 80", /diameter 168\.3 schedule 80/i],
    ["tiende mag van 8 dik", /diameter 273 van 8 dik/i],
    ["een vierde van zes dik", /een diameter 114\.3 van 6 dik/i],
    [
      "Hoe lang moet ik stralen om een 2 duimer van schedule 80 met de stangste selenium en een Focus van 500",
      /de sterkste selenium/i,
    ],
    [
      "kan ik draadje maar ik zie dat mijn plaats van ardijk volgens SV",
      /welk draadje moet ik zien op een plaat van 8 dik volgens ASME/i,
    ],
  ];
  for (const [inp, rx] of spraakCases) {
    const out = norm(inp);
    assert(`Spraak: "${inp}"`, rx.test(out), out);
  }

  // 2. False-Positive Veiligheidschecks
  const safeCases = [
    ["minimale doorstraalde dikte voor water in een stalen pijp", (o) => o === "minimale doorstraalde dikte voor water in een stalen pijp"],
    ["de kleinere buis is groter dan drie meter", (o) => o === "de kleinere buis is groter dan 3 meter"],
    ["de pijp is dikker dan 12 mm", (o) => o === "de pijp is dikker dan 12 mm"],
    ["mijn voorkeur gaat uit naar selenium", (o) => o === "mijn voorkeur gaat uit naar selenium"],
    ["enkel wand dubbel beeld", (o) => !/\bSWSI\b/i.test(o)],
    ["97969M (25.2 Ci)", (o) => o.toLowerCase() === "97969m (25.2 ci)"],
    ["achter de collimator", (o) => o === "achter de collimator"],
    ["achteraan de leiding", (o) => o === "achteraan de leiding"],
    ["Ik straal 1 minuut en heb zwarting 1.5 hoe krijg ik 2.5", (o) => !/\bminffd\b/i.test(o) && /\b1 minuut\b/i.test(o)],
  ];
  for (const [inp, fn] of safeCases) {
    const out = norm(inp);
    assert(`Veiligheid: "${inp}"`, fn(out), out);
  }

  // 3. E2E Rekenmodules
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("Wat is de minimale ffd op een 2 duimer volgens klasse b met een selenium?");
    const txt = stripTags(res && res.text);
    assert("E2E MinFFD in cm", /Minimaal 75\.2 cm \(752 mm\)/i.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("hoeveel opnames moet ik maken op een DN150 van schedule XXS met een Yxlon 300 en een focus van 350 mm volgens klasse b");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Opnames DN150 XXS FFD>De",
      /21\.95 mm/.test(txt) && /7 opnames/.test(txt) && /375 mm/.test(txt) && !/welke opstelling/i.test(txt) && !/wat is de wanddikte/i.test(txt),
      txt
    );
  }
  {
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("Hoeveel lood heb ik nodig om een afzetting van 10 meter te maken met een selenium bron");
    const res = await RT.verwerkUniverseleVraag("97969M (25.2 Ci)");
    const txt = stripTags(res && res.text);
    assert("E2E Lood 97969M zonder 97969 meter", /\d+(?:\.\d+)? Curie Se-75/i.test(txt) && /10 meter/i.test(txt) && !/97969 meter/i.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("ik straal 2 minuten op 500 mm, hoelang moet ik stralen op 700 mm");
    const txt = stripTags(res && res.text);
    assert("E2E Focusverandering", /3m 55s/.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("welk draadje voor 10 mm dik op een plaat volgens klasse b");
    const txt = stripTags(res && res.text);
    assert("E2E BKI draadje", /\bW14\b/.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("gevuld met benzeen 6 duimer wand 6");
    const txt = stripTags(res && res.text);
    assert("E2E Gevulde leiding", /Benzeen/i.test(txt) && /879 kg\/m/i.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("Ik straal 1 minuut en heb zwarting 1.5 hoe krijg ik 2.5");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Zwarting tijd 1.5 -> 2.5 zonder MinFFD fout",
      /1 minuut en 40 seconden/i.test(txt) && !/minimale film-focusafstand/i.test(txt) && !/Volgens welke norm/i.test(txt),
      txt
    );
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("Ik heb een staling steeds van 1 minuut en Sword 1.5 hoe ga krijg ik zwart in 2.5"));
    const txt = stripTags(res && res.text);
    assert("E2E Spraak Zwarting staling steeds + Sword", /1 minuut en 40 seconden/i.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("Hoe dik is een teamd want ik ga zo 40"));
    const txt = stripTags(res && res.text);
    assert("E2E Spraak 10 duimer Sch 40 (teamd want ik ga zo 40)", /9\.27 mm/.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag(
      RT.corrigeerSpraakTekst("Hoe lang moet ik stralen op een 2 duimer van schouder 80 voor een cm klasse B met een Focus van 1 meter")
    );
    RT.selecteerBronUitDropdown("bron_97969M");
    const res = await RT.verwerkUniverseleVraag("25.1 Curie");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Stralingstijd schouder 80 + cm klasse B direct berekend",
      /Stralingstijd voor/i.test(txt) && /2 duimer/i.test(txt) && !/Wat is de leidingmaat/i.test(txt),
      txt
    );
  }
  {
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("Hoe lang moet ik stralen op een 2 duimer met een focus van 1 meter");
    RT.selecteerBronUitDropdown("bron_97969M");
    const res = await RT.verwerkUniverseleVraag("25.1 Curie");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Stralingstijd bekende diameter vraagt alleen wanddikte/schedule",
      /2 duimer/i.test(txt) && /wanddikte/i.test(txt) && !/Wat is de leidingmaat/i.test(txt),
      txt
    );
  }
  {
    RT.resetGespreksGeheugen();
    RT.selecteerBronUitDropdown("balteau_ceram");
    const res = await RT.verwerkUniverseleVraag("Asme, balteau, hoeveel opnames moet ik maken op een 8 duim van 7.8 dik");
    const txt = stripTags(res && res.text);
    assert(
      "E2E X-ray Balteau voorgestelde FFD is De+150 (369 mm) en niet De+15 (234 mm)",
      /369 mm/.test(txt) && !/234 mm/.test(txt),
      txt
    );
  }
  {
    RT.resetGespreksGeheugen();
    RT.selecteerBronUitDropdown("balteau_rondstraler");
    const res = await RT.verwerkUniverseleVraag("Asme, hoeveel opnames moet ik maken op een 8 duim van 7.8 dik");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Balteau Rondstraler gebruikt opstelling centraal en FFD = De/2 (110 mm)",
      /centrale \(panoramische\) opstelling/i.test(txt) && /1 opname/i.test(txt) && /110 mm/.test(txt) && RT.actiefGespreksGeheugen.sfd === 110,
      `${txt} | sfd=${RT.actiefGespreksGeheugen.sfd}`
    );
    const voorgesteld = RT.bepaalVoorgesteldeFFD({ diameter: 219.1, bronTekst: "Balteau Rondstraler (5.0 mm)", bronType: "Rontgen" }, "");
    assert("bepaalVoorgesteldeFFD voor Rondstraler is halve diameter (110 mm)", voorgesteld === 110, `got=${voorgesteld}`);
  }
  {
    RT.resetGespreksGeheugen();
    const res1 = await RT.verwerkUniverseleVraag("Wat is de minimale FFD volgens asme als ik een brongrootte heb van 3 en mijn ofa is 50");
    const txt1 = stripTags(res1 && res1.text);
    assert(
      "E2E MinFFD ASME met brongrootte 3 en OFA 50 vraagt om wanddikte (wt voor Ug)",
      /wanddikte/i.test(txt1) && RT.actiefGespreksGeheugen.diameter === null && RT.actiefGespreksGeheugen.wanddikte === null && RT.actiefGespreksGeheugen.ofa === 50 && RT.actiefGespreksGeheugen.brongrootte === 3,
      `${txt1} | mem=${JSON.stringify({ d: RT.actiefGespreksGeheugen.diameter, wt: RT.actiefGespreksGeheugen.wanddikte, ofa: RT.actiefGespreksGeheugen.ofa, bg: RT.actiefGespreksGeheugen.brongrootte })}`
    );
    const res2 = await RT.verwerkUniverseleVraag("10 mm dik");
    const txt2 = stripTags(res2 && res2.text);
    assert(
      "E2E MinFFD ASME met brongrootte 3, OFA 50 en wt 10 mm -> 344 mm (Ug 0.51, conform MinFFD.html)",
      /344 mm/.test(txt2) && /OFA 50 mm/i.test(txt2),
      txt2
    );
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("kan ik draadje maar ik zie dat mijn plaats van ardijk volgens SV"));
    const txt = stripTags(res && res.text);
    assert("E2E Spraak draadje plaat 8 dik ASME", /ASME/i.test(txt) && /8(?:\.0)? mm/i.test(txt), txt);
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("Hoe bereken ik de onscherpte bij asme?");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Kennisvraag: Hoe bereken ik de onscherpte bij ASME (Ug formule + grenzen)",
      /F (?:&times;|×) d/i.test(txt) && /FFD (?:&minus;|−) d/i.test(txt) && /0\.51 mm/i.test(txt) && /0\.76 mm/i.test(txt) && /1\.02 mm/i.test(txt),
      txt
    );
  }
  {
    RT.resetGespreksGeheugen();
    const rAlara = await RT.verwerkUniverseleVraag("Wat is het ALARA principe?");
    assert("E2E Kennisvraag: ALARA principe", /As Low As Reasonably Achievable/i.test(stripTags(rAlara && rAlara.text)), stripTags(rAlara && rAlara.text));

    const rGrens10 = await RT.verwerkUniverseleVraag("Grens 10 microSv/uur", { isChip: true });
    assert("E2E Chip: Grens 10 microSv/uur geeft uitleg gecontroleerde zone (niet NDO-groeperingen)", /gecontroleerde zone/i.test(stripTags(rGrens10 && rGrens10.text)) && /Euratom/i.test(stripTags(rGrens10 && rGrens10.text)), stripTags(rGrens10 && rGrens10.text));

    const rD4D7 = await RT.verwerkUniverseleVraag("Film D4 vs D7", { isChip: true });
    assert("E2E Chip: Film D4 vs D7 geeft Agfa Structurix uitleg", /Agfa Structurix/i.test(stripTags(rD4D7 && rD4D7.text)), stripTags(rD4D7 && rD4D7.text));

    const rRadi = await RT.verwerkUniverseleVraag("Wat betekent R.A.D.I?");
    const tRadi = stripTags(rRadi && rRadi.text);
    assert("E2E App-info: Wat betekent R.A.D.I? legt alle 4 woorden uit", /Radiografie Assistent Deterministische Inferentie/i.test(tRadi) && /Deterministische/i.test(tRadi) && /Inferentie/i.test(tRadi), tRadi);

    const rHvl = await RT.verwerkUniverseleVraag("Wat is de halveringsdikte HVL?");
    assert("E2E Kennisvraag: Halveringsdikte HVL", /Half Value Layer/i.test(stripTags(rHvl && rHvl.text)) && /3\.0 mm/i.test(stripTags(rHvl && rHvl.text)), stripTags(rHvl && rHvl.text));

    const rZwart = await RT.verwerkUniverseleVraag("Wat is de formule van zwarting?");
    assert("E2E Kennisvraag: Zwarting formule", /log\s*10/i.test(stripTags(rZwart && rZwart.text)), stripTags(rZwart && rZwart.text));

    const rLood = await RT.verwerkUniverseleVraag("Waarom gebruiken we loodfolie in de cassette?");
    assert("E2E Kennisvraag: Loodfolie / Versterkingsschermen", /foto-elektronen/i.test(stripTags(rLood && rLood.text)) && /Loodfolie/i.test(stripTags(rLood && rLood.text)), stripTags(rLood && rLood.text));

    const rVerval = await RT.verwerkUniverseleVraag("Hoe bereken ik het radioactief verval?");
    assert("E2E Kennisvraag: Radioactief verval formule", /73\.83 dagen/i.test(stripTags(rVerval && rVerval.text)), stripTags(rVerval && rVerval.text));
  }
  {
    RT.resetGespreksGeheugen();
    let openedUrl = null;
    context.open = (url) => { openedUrl = url; return {}; };
    RT.verstuurSuggestie("lasfout.html");
    assert("Chip lasfout.html opent directe URL in plaats van chatvraag", openedUrl === "lasfout.html", `openedUrl=${openedUrl}`);

    elMap["rt-ai-input"].value = "welke lasfouten ken je?";
    RT.verstuurTekst();
    await new Promise((r) => setImmediate(r));
    const html = elMap["rt-ai-response"].innerHTML;
    assert("UI rendert lasfout.html chip als echte <a>-link", /<a href="lasfout\.html"[^>]*class="rt-ai-chip-btn"/i.test(html), html.slice(-260));
  }
  {
    RT.resetGespreksGeheugen();
    const res = await RT.verwerkUniverseleVraag("Ik heb met de sterkste selenium een afzetting van 5 meter en er zit een betonnen muur tussen van 10cm, hoeveel lood heb ik nodig om de afzetting goed te krijgen?");
    const txt = stripTags(res && res.text);
    assert(
      "E2E Afzetting lood nodig met 10cm betonnen muur (sterkste Se-75, 5 meter)",
      /10 cm \(100 mm\) beton/i.test(txt) && /HVL beton = 30 mm/i.test(txt) && /mm lood/i.test(txt) && RT.actiefGespreksGeheugen.betonMm === 100 && RT.actiefGespreksGeheugen.sfd === null && RT.actiefGespreksGeheugen.diameter === null,
      `${txt} | mem=${JSON.stringify({ beton: RT.actiefGespreksGeheugen.betonMm, sfd: RT.actiefGespreksGeheugen.sfd, d: RT.actiefGespreksGeheugen.diameter })}`
    );

    const resDt = await RT.verwerkUniverseleVraag("Wat is het dosistempo op 5 meter achter een bakstenen muur van 20 cm met 30 Ci Ir-192?");
    const txtDt = stripTags(resDt && resDt.text);
    assert(
      "E2E Dosistempo achter 20 cm bakstenen muur (30 Ci Ir-192, 5 meter)",
      /20 cm \(200 mm\) baksteen/i.test(txtDt) && /HVL baksteen = 60 mm/i.test(txtDt) && /μSv\/uur/i.test(txtDt),
      txtDt
    );

    RT.resetGespreksGeheugen();
    const resAfst = await RT.verwerkUniverseleVraag("Wat is de afzettingsafstand voor 30 Ci Ir-192 met een betonnen muur van 15 cm?");
    const txtAfst = stripTags(resAfst && resAfst.text);
    assert(
      "E2E Afzettingsafstand met 15 cm betonnen muur (30 Ci Ir-192)",
      /15 cm \(150 mm\) beton/i.test(txtAfst) && /Incl\. 15 cm beton/i.test(txtAfst),
      txtAfst
    );

    RT.resetGespreksGeheugen();
    const resMuur1 = await RT.verwerkUniverseleVraag("Ik heb met de sterkste selenium een afzetting van 5 meter en er zit een muur van 10cm tussen, hoeveel lood heb ik nodig?");
    const txtMuur1 = stripTags(resMuur1 && resMuur1.text);
    assert(
      "E2E Onbekende muur 10cm vraagt om beton of baksteen",
      /beton/i.test(txtMuur1) && /baksteen/i.test(txtMuur1) && Array.isArray(resMuur1.chips) && resMuur1.chips.includes("Beton") && resMuur1.chips.includes("Baksteen"),
      txtMuur1
    );
    const resMuur2 = await RT.verwerkUniverseleVraag("Beton", { isChip: true });
    const txtMuur2 = stripTags(resMuur2 && resMuur2.text);
    assert(
      "E2E Vervolgkeuze Beton rekent direct door met 10 cm beton",
      /10 cm \(100 mm\) beton/i.test(txtMuur2) && /mm lood/i.test(txtMuur2) && RT.actiefGespreksGeheugen.betonMm === 100 && !RT.actiefGespreksGeheugen.muurOnbekendMm,
      txtMuur2
    );

    RT.resetGespreksGeheugen();
    const resMuurAfst1 = await RT.verwerkUniverseleVraag("Wat is het dosistempo achter een muur op 5 meter met de sterkste iridium");
    const txtMuurAfst1 = stripTags(resMuurAfst1 && resMuurAfst1.text);
    assert(
      "E2E 'achter een muur op 5 meter' ziet 5 meter als afstand (niet als 500 cm muur!) en vraagt dikte+materiaal",
      !/500 cm|5000 mm/i.test(txtMuurAfst1) && /dikte/i.test(txtMuurAfst1) && RT.actiefGespreksGeheugen.afzettingDoelMeter === 5 && !RT.actiefGespreksGeheugen.muurOnbekendMm,
      `${txtMuurAfst1} | doelM=${RT.actiefGespreksGeheugen.afzettingDoelMeter} | muur=${RT.actiefGespreksGeheugen.muurOnbekendMm}`
    );
    const resMuurAfst2 = await RT.verwerkUniverseleVraag("10 cm beton", { isChip: true });
    const txtMuurAfst2 = stripTags(resMuurAfst2 && resMuurAfst2.text);
    assert(
      "E2E Vervolg '10 cm beton' rekent dosistempo op 5 meter met 10 cm beton",
      /5 meter/i.test(txtMuurAfst2) && /10 cm \(100 mm\) beton/i.test(txtMuurAfst2) && /μSv\/uur/i.test(txtMuurAfst2),
      txtMuurAfst2
    );
    const resMuurAfst3 = await RT.verwerkUniverseleVraag("en met een loodplaat ertussen");
    const txtMuurAfst3 = stripTags(resMuurAfst3 && resMuurAfst3.text);
    assert(
      "E2E Vervolg 'en met een loodplaat ertussen' blijft in dosistempo-modus (μSv/uur, niet meters)",
      /Dosistempo op 5 meter/i.test(txtMuurAfst3) && /6 mm lood/i.test(txtMuurAfst3) && /10 cm \(100 mm\) beton/i.test(txtMuurAfst3) && /μSv\/uur/i.test(txtMuurAfst3),
      txtMuurAfst3
    );
  }
  {
    RT.resetGespreksGeheugen();
    elMap["rt-ai-input"].value = "halveringstijd van selenium";
    RT.verstuurTekst();
    await new Promise((r) => setImmediate(r));
    const kopieTekst = RT.kopieerGesprek();
    assert(
      "QOL kopieerGesprek geeft leesbare platte tekst zonder HTML-tags",
      /R\.A\.D\.I\. Gesprek/i.test(kopieTekst) && /119\.78 dagen/.test(kopieTekst) && !/<div|<strong/i.test(kopieTekst),
      kopieTekst.slice(0, 200)
    );
    const mailUrl = RT.meldFoutViaMail();
    assert(
      "QOL meldFoutViaMail bouwt direct vooraf ingevulde mailto-link naar vincepall@gmail.com",
      /^mailto:vincepall@gmail\.com\?subject=/.test(mailUrl) && decodeURIComponent(mailUrl).includes("119.78 dagen"),
      mailUrl.slice(0, 180)
    );
  }
  {
    // Audit-fixes regressietests
    RT.resetGespreksGeheugen();
    const rAsmeCentraal = await RT.verwerkUniverseleVraag("Mag ik een pijp met diameter 700 mm van 60 mm dik centraal schieten met focus 3 mm volgens ASME?");
    const tAsmeCentraal = stripTags(rAsmeCentraal && rAsmeCentraal.text);
    assert(
      "Audit fix 1: berekenMagIk ASME centraal wt=60 mm gebruikt Ug=0.76 (min FFD 297 mm, niet 413 mm)",
      /297 mm/.test(tAsmeCentraal) && !/413 mm/.test(tAsmeCentraal) && /Ja, dat is toegestaan/i.test(tAsmeCentraal),
      tAsmeCentraal
    );

    const bkiRvs = RT.geefBkiMateriaalgroepInfo("RVS 316Ti");
    const bkiTin = RT.geefBkiMateriaalgroepInfo("Tinbrons");
    const bkiTi = RT.geefBkiMateriaalgroepInfo("Titanium Grade 2");
    assert(
      "Audit fix 3: RVS 316Ti (FE) en Tinbrons (CU) niet als TI EN; Titanium wel TI EN",
      bkiRvs && bkiRvs.isoGroup === "FE" && bkiTin && bkiTin.isoGroup === "CU" && bkiTi && bkiTi.isoGroup === "TI",
      JSON.stringify({ bkiRvs, bkiTin, bkiTi })
    );

    RT.resetGespreksGeheugen();
    const rAsmeEq = await RT.verwerkUniverseleVraag("Welk draadje in plaats van ASME draadje 6?");
    const tAsmeEq = stripTags(rAsmeEq && rAsmeEq.text);
    assert(
      "Audit fix 2: ASME 6 (W12) staat op 6 FE EN of 10 FE EN (niet 13 FE EN)",
      /6 FE EN of 10 FE EN/.test(tAsmeEq) && !/13 FE EN/.test(tAsmeEq),
      tAsmeEq
    );

    RT.resetGespreksGeheugen();
    const rBuis60 = await RT.verwerkUniverseleVraag("5.99 mA*min bij 3 mA");
    const tBuis60 = stripTags(rBuis60 && rBuis60.text);
    assert(
      "Audit fix 4: geen '1 minuut en 60 seconden' afrondingsbug bij buistabel",
      !/60 seconden/.test(tBuis60) && /2 minuten/.test(tBuis60),
      tBuis60
    );

    RT.resetGespreksGeheugen();
    const rBundel = await RT.verwerkUniverseleVraag("Welke focus heb ik nodig voor een 48 cm film bij een openingshoek van 35 graden?");
    const tBundel = stripTags(rBundel && rBundel.text);
    assert(
      "Audit fix 5: bundelbreedte gebruikt customAngle 35° bij minimale focusvraag (762 mm)",
      /35°/.test(tBundel) && /762 mm/.test(tBundel),
      tBundel
    );

    RT.resetGespreksGeheugen();
    const rVervalTerug = await RT.verwerkUniverseleVraag("Wat was een 50 Ci Ir-192 bron 30 dagen geleden?");
    const tVervalTerug = stripTags(rVervalTerug && rVervalTerug.text);
    assert(
      "Audit fix 6: bronverval 'wat was ... 30 dagen geleden' rekent terug (66.22 Ci, niet 37.75 Ci)",
      /66\.22 Ci/.test(tVervalTerug) && !/37\.75 Ci/.test(tVervalTerug),
      tVervalTerug
    );

    RT.resetGespreksGeheugen();
    const rAsmeDraad1 = await RT.verwerkUniverseleVraag("Welk draadje moet ik zien op een plaat van 6 mm volgens ASME?");
    assert(
      "Audit fix 7a: ASME draadje toont ASTM eerst (EN tussen haakjes) + vraagt lasoverdikte met Lascategorie.png en chips A/B/C/D",
      /ASTM #5 \(EN W13\)/.test(rAsmeDraad1.text) && /Lascategorie\.png/.test(rAsmeDraad1.text) && rAsmeDraad1.chips.includes("Lastype A"),
      rAsmeDraad1.text.slice(0, 260)
    );
    const rAsmeDraad2 = await RT.verwerkUniverseleVraag("Lastype A", { isChip: true });
    const tAsmeDraad2 = stripTags(rAsmeDraad2 && rAsmeDraad2.text);
    assert(
      "Audit fix 7b: Lastype A telt 2.5 mm overdikte op bij 6 mm (8.5 mm -> ASTM #6 (EN W12))",
      /ASTM #6 \(EN W12\)/.test(tAsmeDraad2) && /8\.5 mm/.test(tAsmeDraad2),
      tAsmeDraad2
    );

    RT.resetGespreksGeheugen();
    const rZwCompact = await RT.verwerkUniverseleVraag("Ik straal 1m20s en heb zwarting 2.0, hoelang moet ik stralen om 2.5 te krijgen");
    const tZwCompact = stripTags(rZwCompact && rZwCompact.text);
    assert(
      "E2E Compacte tijd 1m20s bij zwarting 2.0 -> 2.5 geeft 1m 40s (100s) zonder DN50/wanddikte in geheugen",
      /1m 40s/.test(tZwCompact) && /100s/.test(tZwCompact) && RT.actiefGespreksGeheugen.diameter === null && RT.actiefGespreksGeheugen.wanddikte === null,
      `${tZwCompact} | mem=${JSON.stringify({ d: RT.actiefGespreksGeheugen.diameter, wt: RT.actiefGespreksGeheugen.wanddikte })}`
    );

    RT.resetGespreksGeheugen();
    const rMaWissel = await RT.verwerkUniverseleVraag("Ik straal 2 minuten met 3 mA hoelang is het met 5 mA");
    const tMaWissel = stripTags(rMaWissel && rMaWissel.text);
    assert(
      "E2E Buisstroom (mA) wissel: 2 minuten bij 3 mA -> 5 mA geeft 1m 12s (6 mA·min)",
      /1m 12s/.test(tMaWissel) && /3 mA/.test(tMaWissel) && /5 mA/.test(tMaWissel),
      tMaWissel
    );
    const rMaVervolg = await RT.verwerkUniverseleVraag("hoelang met 1.75");
    const tMaVervolg = stripTags(rMaVervolg && rMaVervolg.text);
    assert(
      "E2E Buisstroom vervolgvraag 'hoelang met 1.75' rekent direct door (6 mA·min -> 3m 26s)",
      /3m 26s/.test(tMaVervolg) && /1\.75 mA/.test(tMaVervolg),
      tMaVervolg
    );

    RT.resetGespreksGeheugen();
    const rCombo1 = await RT.verwerkUniverseleVraag("ik straal 1 minuut met 2 mA op d4, hoelang is het met 4 mA op d5");
    const tCombo1 = stripTags(rCombo1 && rCombo1.text);
    assert("E2E Combinatie mA + film: 1m bij 2mA D4 -> 4mA D5 = 18s", /18 seconden/.test(tCombo1), tCombo1);
    const rCombo2 = await RT.verwerkUniverseleVraag("en met 3 ma");
    const tCombo2 = stripTags(rCombo2 && rCombo2.text);
    assert(
      "E2E Combinatie vervolg 'en met 3 ma' past D4->D5 niet dubbel toe (18s * 4/3 = 24s, niet 14s)",
      /24 seconden/.test(tCombo2) && !/14 seconden/.test(tCombo2),
      tCombo2
    );

    // Regressietests voor alle 9 vervolgvraag-fixes
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("1 minuut op 80 cm, hoelang op 56 cm");
    const rFoc100 = await RT.verwerkUniverseleVraag("en op 100 cm");
    const tFoc100 = stripTags(rFoc100 && rFoc100.text);
    assert("Vervolg 1: 'en op 100 cm' blijft focuswissel (niet Scheur code 100)", /56 naar 100 cm FFD/.test(tFoc100) && !/Scheur/i.test(tFoc100), tFoc100);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("2 minuten met 30 Ci, hoelang met 20 Ci");
    const rCi15 = await RT.verwerkUniverseleVraag("en met 15 Ci");
    const tCi15 = stripTags(rCi15 && rCi15.text);
    assert("Vervolg 2: 'en met 15 Ci' rekent door van 20 Ci naar 15 Ci (4 minuten)", /van 20 Ci naar 15 Ci/.test(tCi15) && /4 minuten/.test(tCi15), tCi15);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("1 minuut op D7, hoelang op D4");
    const rFilmD5 = await RT.verwerkUniverseleVraag("en op D5");
    const tFilmD5 = stripTags(rFilmD5 && rFilmD5.text);
    assert("Vervolg 3: 'en op D5' rekent van D4 naar D5 (1m 28s)", /D4 naar D5/.test(tFilmD5) && /1m 28s/.test(tFilmD5), tFilmD5);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("ik straal 1 minuut en heb zwarting 1.5, hoe krijg ik 2.5");
    const rZw3 = await RT.verwerkUniverseleVraag("en naar 3.0");
    const tZw3 = stripTags(rZw3 && rZw3.text);
    assert("Vervolg 4: zwarting 'en naar 3.0' rekent door van 2.5 naar 3.0 (2 minuten)", /van 2\.5 naar 3/.test(tZw3) && /2 minuten/.test(tZw3), tZw3);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("hoeveel opnames op een 6 duimer van 8 dik volgens klasse B");
    await RT.verwerkUniverseleVraag("400 mm");
    const rOpnCentr = await RT.verwerkUniverseleVraag("en centraal");
    const tOpnCentr = stripTags(rOpnCentr && rOpnCentr.text);
    assert("Vervolg 5: opnames 'en centraal' zet FFD op halve diameter (84 mm, niet 400 mm)", /84 mm/.test(tOpnCentr) && !/400 mm/.test(tOpnCentr), tOpnCentr);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("hoeveel kV op 10 mm staal");
    const rKv15 = await RT.verwerkUniverseleVraag("en 15 mm");
    const tKv15 = stripTags(rKv15 && rKv15.text);
    assert("Vervolg 6: KV-regel 'en 15 mm' werkt wanddikte bij naar 15 mm (30.0 mm dubbelwandig)", /30\.0 mm/.test(tKv15), tKv15);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("hoe lang stralen op een 6 duimer sch 40 met 25 Ci Se-75 op 400 mm");
    const rStr500 = await RT.verwerkUniverseleVraag("en op 500 mm");
    const tStr500 = stripTags(rStr500 && rStr500.text);
    assert("Vervolg 7: stralingstijd 'en op 500 mm' werkt FFD bij naar 500 mm", /500 mm/.test(tStr500), tStr500);

    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("bundelbreedte balteau op 80 cm");
    const rBund120 = await RT.verwerkUniverseleVraag("en op 1 meter 20");
    const tBund120 = stripTags(rBund120 && rBund120.text);
    assert("Vervolg 8a: bundelbreedte 'en op 1 meter 20' onthoudt Balteau Ceram 300", /Balteau Ceram 300/.test(tBund120) && /1200 mm/.test(tBund120), tBund120);
    const rBundSmart = await RT.verwerkUniverseleVraag("en met smart evo");
    const tBundSmart = stripTags(rBundSmart && rBundSmart.text);
    assert("Vervolg 8b: bundelbreedte 'en met smart evo' onthoudt 1200 mm", /Smart EVO/.test(tBundSmart) && /1200 mm/.test(tBundSmart), tBundSmart);

    RT.resetGespreksGeheugen();
    const rLas10 = await RT.verwerkUniverseleVraag("hoe groot mag een porie zijn bij 10 mm level 1");
    const tLas10 = stripTags(rLas10 && rLas10.text);
    assert("Vervolg 9: lasfout 'bij 10 mm level 1' leest 10 mm (niet 1 mm uit level 1)", /wanddikte van 10 mm/.test(tLas10), tLas10);

    RT.resetGespreksGeheugen();
    const rTriple = await RT.verwerkUniverseleVraag("ik straal 2 minuten op 80 op d4 met 6 mA, hoelang is het op 56 op d5 met 3 mA");
    const tTriple = stripTags(rTriple && rTriple.text);
    assert(
      "E2E Triple combinatie (focus 80->56 + film D4->D5 + mA 6->3) berekent alle 3 (1m 11s)",
      /80 naar 56 cm FFD/.test(tTriple) && /6 mA naar 3 mA/.test(tTriple) && /D4 naar D5/.test(tTriple) && /1m 11s/.test(tTriple),
      tTriple
    );

    RT.resetGespreksGeheugen();
    const rMaMinCombo = await RT.verwerkUniverseleVraag("Ik heb 20 mA*min op 80 op D4, hoelang moet ik stralen op 56 op D5 met 4 mA?");
    const tMaMinCombo = stripTags(rMaMinCombo && rMaMinCombo.text);
    assert(
      "E2E mA*min combinatie (20 mA*min bij 4 mA + focus 80->56 + film D4->D5 = 1m 28s)",
      /20 mA\*min bij 4 mA = 5m 00s/.test(tMaMinCombo) && /80 naar 56 cm FFD/.test(tMaMinCombo) && /D4 naar D5/.test(tMaMinCombo) && /1m 28s/.test(tMaMinCombo),
      tMaMinCombo
    );

    RT.resetGespreksGeheugen();
    const rOmtrek = await RT.verwerkUniverseleVraag("Wat is de omtrek van een 8 duimer");
    const tOmtrek = stripTags(rOmtrek && rOmtrek.text);
    assert(
      "E2E Omtrek van een 8 duimer (68.8 cm / 688.3 mm, geen opnames-wizard)",
      /68\.8 cm/.test(tOmtrek) && /688\.3 mm/.test(tOmtrek) && !/welke opstelling/i.test(tOmtrek),
      tOmtrek
    );

    RT.resetGespreksGeheugen();
    const rVerdeel = await RT.verwerkUniverseleVraag("Hoe verdeel ik een 4 duimer in 7 opnames");
    const tVerdeel = stripTags(rVerdeel && rVerdeel.text);
    assert(
      "E2E Verdelen 4 duimer in 7 opnames (5.1 cm, Film 1 = 0.0 cm t/m Film 7 = 30.8 cm)",
      /Effectieve filmlengte: 5\.1 cm/.test(tVerdeel) &&
        /Film 1 = 0\.0 cm/.test(tVerdeel) &&
        /Film 2 = 5\.1 cm/.test(tVerdeel) &&
        /Film 3 = 10\.3 cm/.test(tVerdeel) &&
        /Film 7 = 30\.8 cm/.test(tVerdeel),
      tVerdeel
    );

    RT.resetGespreksGeheugen();
    const rOpn4 = await RT.verwerkUniverseleVraag("Hoeveel opnames op een 4 duimer van 6 dik volgens klasse B met 40cm focus?");
    const tOpn4 = stripTags(rOpn4 && rOpn4.text);
    assert(
      "E2E Aantal opnames toont effectieve filmlengte (cm) zonder graden + chip 'Verdelen van de opnames'",
      /Effectieve filmlengte: \d+\.\d cm/.test(tOpn4) &&
        !/om de \d+°/.test(tOpn4) &&
        Array.isArray(rOpn4.chips) &&
        rOpn4.chips.includes("Verdelen van de opnames"),
      tOpn4
    );
    const rOpn4Verdeel = await RT.verwerkUniverseleVraag("Verdelen van de opnames", { isChip: true });
    const tOpn4Verdeel = stripTags(rOpn4Verdeel && rOpn4Verdeel.text);
    assert(
      "E2E Chip 'Verdelen van de opnames' gebruikt berekende aantal opnames en diameter uit geheugen",
      /Effectieve filmlengte: \d+\.\d cm/.test(tOpn4Verdeel) && /Film 1 = 0\.0 cm/.test(tOpn4Verdeel),
      tOpn4Verdeel
    );

    // Spraakherstel T5/T4/T7 -> D5/D4/D7 + mA*min focus+film zonder mA + vervolg met mA
    assert(
      "Spraakherstel: 'op T5' wordt gecorrigeerd naar 'op D5'",
      /\bop D5\b/.test(RT.corrigeerSpraakTekst("Hoe lang moet ik stralen op 1 meter 45 Focus op T5")),
      RT.corrigeerSpraakTekst("Hoe lang moet ik stralen op 1 meter 45 Focus op T5")
    );
    RT.resetGespreksGeheugen();
    const rMaMinGeenMa = await RT.verwerkUniverseleVraag(
      RT.corrigeerSpraakTekst("Ik heb een stralingstijd van 8 mA*min op 80 Focus op D4 Hoe lang moet ik stralen op 1 meter 45 Focus op T5")
    );
    const tMaMinGeenMa = stripTags(rMaMinGeenMa && rMaMinGeenMa.text);
    assert(
      "E2E 8 mA*min (80->145 cm, D4->T5/D5) zonder mA rekent 15.77 mA·min + tabel uit",
      /80 naar 145 cm FFD/.test(tMaMinGeenMa) &&
        /D4 naar D5/.test(tMaMinGeenMa) &&
        /15\.77 mA(?:\*|·|&middot;)min/.test(tMaMinGeenMa) &&
        /Bij 4 mA\s*:\s*3m 57s/.test(tMaMinGeenMa) &&
        Array.isArray(rMaMinGeenMa.chips) &&
        rMaMinGeenMa.chips.includes("4 mA"),
      tMaMinGeenMa
    );
    const rMaMinMet4Ma = await RT.verwerkUniverseleVraag("4 mA", { isChip: true });
    const tMaMinMet4Ma = stripTags(rMaMinMet4Ma && rMaMinMet4Ma.text);
    assert(
      "E2E Vervolg '4 mA' na 8 mA*min focus+film rekent definitieve tijd uit (3m 57s)",
      /80 naar 145 cm FFD/.test(tMaMinMet4Ma) && /D4 naar D5/.test(tMaMinMet4Ma) && /3m 57s/.test(tMaMinMet4Ma),
      tMaMinMet4Ma
    );

    // Timer-knop + ingebouwde timer API + mini-SVG bij verdelen van opnames
    assert(
      "Timer API: openTimer, minimaliseerTimer en sluitTimer zijn beschikbaar op RtAssistant",
      typeof RT.openTimer === "function" && typeof RT.minimaliseerTimer === "function" && typeof RT.sluitTimer === "function",
      typeof RT.openTimer
    );
    assert(
      "Geen timer-knop bij X-ray / mA / mA*min vragen (röntgenbuizen hebben ingebouwde timer)",
      !/openTimer\(/.test(rMaMinMet4Ma && rMaMinMet4Ma.text),
      rMaMinMet4Ma && rMaMinMet4Ma.text
    );
    RT.resetGespreksGeheugen();
    const rGammaTimer = await RT.verwerkUniverseleVraag("Hoelang moet ik stralen met een selenium van 30 curie op een 10 duimer van 8 dik?");
    assert(
      "Wel timer-knop bij gammabron stralingstijd (openTimer)",
      /openTimer\(/.test(rGammaTimer && rGammaTimer.text),
      rGammaTimer && rGammaTimer.text
    );
    assert(
      "Mini-SVG rondnaadschets aanwezig bij verdelen van opnames",
      /<svg[\s\S]*Rondnaad filmverdeling[\s\S]*<\/svg>/.test(rVerdeel && rVerdeel.text),
      rVerdeel && rVerdeel.text
    );
    assert(
      "Workflow-chips verschijnen automatisch na complete leidingberekening (opnames -> verdelen, min FFD, draadje, stralingstijd)",
      Array.isArray(rOpn4.chips) &&
        rOpn4.chips.includes("Verdelen van de opnames") &&
        rOpn4.chips.includes("Minimale FFD") &&
        rOpn4.chips.includes("BKI draadje") &&
        rOpn4.chips.includes("Stralingstijd"),
      JSON.stringify(rOpn4.chips)
    );
    assert(
      "Spraakherstel: 'Aantal opnames' blijft 'Aantal opnames' (geen 'tantaal opnames')",
      !/tantaal/i.test(RT.corrigeerSpraakTekst("Aantal opnames")) && /\baantal opnames\b/i.test(RT.corrigeerSpraakTekst("Aantal opnames")),
      RT.corrigeerSpraakTekst("Aantal opnames")
    );
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("Hoelang moet ik stralen met een selenium van 30 curie op een 10 duimer van 8 dik?");
    const rChipOpn = await RT.verwerkUniverseleVraag("Aantal opnames", { isChip: true });
    const tChipOpn = stripTags(rChipOpn && rChipOpn.text);
    assert(
      "E2E Chip 'Aantal opnames' na stralingstijd opent opnames-berekening (niet opnieuw stralingstijd)",
      !/Stralingstijd voor/i.test(tChipOpn) && /opnames|klasse|norm/i.test(tChipOpn),
      tChipOpn
    );

    // Opstelling 2/C correctie + nieuwe normvragen in RT-kennisbank
    RT.resetGespreksGeheugen();
    const rOpst2c = await RT.verwerkUniverseleVraag("Wat is opstelling 2/C?");
    const tOpst2c = stripTags(rOpst2c && rOpst2c.text);
    assert(
      "Opstelling 2/C beschrijft 'bron op afstand aan de buitenzijde, film aan de binnenzijde' (geen 'buis contact')",
      /buitenzijde/i.test(tOpst2c) && /binnenzijde/i.test(tOpst2c) && !/buis contact|contact swsi/i.test(tOpst2c),
      tOpst2c
    );
    const rBkiVoorkeur = await RT.verwerkUniverseleVraag("Wat heeft de voorkeur, de BKI aan filmzijde of bronzijde?");
    const tBkiVoorkeur = stripTags(rBkiVoorkeur && rBkiVoorkeur.text);
    assert(
      "Normvraag: BKI voorkeur bronzijde vs filmzijde",
      /bronzijde/i.test(tBkiVoorkeur) && /letter F/i.test(tBkiVoorkeur),
      tBkiVoorkeur
    );
    const rSluier = await RT.verwerkUniverseleVraag("Wat is de maximale grondsluier van een film?");
    const tSluier = stripTags(rSluier && rSluier.text);
    assert(
      "Normvraag: maximale grondsluier <= 0.30",
      /0\.30/.test(tSluier),
      tSluier
    );
    const rPanoBki = await RT.verwerkUniverseleVraag("Hoeveel BKI's moeten er bij een panoramische opname geplaatst worden?");
    const tPanoBki = stripTags(rPanoBki && rPanoBki.text);
    assert(
      "Normvraag: panoramisch 3 BKI's op 120 graden",
      /3 BKI/i.test(tPanoBki) && /120°/.test(tPanoBki),
      tPanoBki
    );
    const rMeters = await RT.verwerkUniverseleVraag("Welke stralingsmeters moet een radiograaf verplicht bij zich hebben?");
    const tMeters = stripTags(rMeters && rMeters.text);
    assert(
      "Normvraag: 3 verplichte stralingsmeters (TLD/BeOSL, EPD, dosistempometer)",
      /TLD/i.test(tMeters) && /BeOSL/i.test(tMeters) && /dosistempometer/i.test(tMeters),
      tMeters
    );
    const rFilmzijde = await RT.verwerkUniverseleVraag("moet ik ergens rekening mee houden als ik de bki aan filmzijde heb?");
    const tFilmzijde = stripTags(rFilmzijde && rFilmzijde.text);
    assert(
      "Normvraag: rekening houden met BKI aan filmzijde -> loden letter F",
      /letter F/i.test(tFilmzijde) && /filmzijde/i.test(tFilmzijde),
      tFilmzijde
    );
    const rBkiPlaats = await RT.verwerkUniverseleVraag("hoe moet ik de bki plaatsen?");
    const tBkiPlaats = stripTags(rBkiPlaats && rBkiPlaats.text);
    assert(
      "Normvraag: hoe moet ik de BKI plaatsen -> dwars over de las, dunste draad naar buiten",
      /dwars over de las/i.test(tBkiPlaats) && /dunste draad/i.test(tBkiPlaats),
      tBkiPlaats
    );
    const rMarkering = await RT.verwerkUniverseleVraag("Wat moet er allemaal op een film staan?");
    const tMarkering = stripTags(rMarkering && rMarkering.text);
    assert(
      "Normvraag: filmmarkeringen bevatten ASME datum",
      /datum/i.test(tMarkering) && /ASME/i.test(tMarkering),
      tMarkering
    );
    const rContr = await RT.verwerkUniverseleVraag("Wat is het verschil tussen contrast en scherpte op een film?");
    assert("Normvraag #4: contrast vs scherpte", /zwartingsverschil/i.test(stripTags(rContr.text)) && /randafbeelding/i.test(stripTags(rContr.text)), stripTags(rContr.text));
    const rShim = await RT.verwerkUniverseleVraag("Wanneer moet ik een shim onder een ASME plaatje leggen?");
    assert("Normvraag #5: shim onder ASME Hole-Type IQI", /overdikte/i.test(stripTags(rShim.text)) && /T-277\.1/.test(stripTags(rShim.text)), stripTags(rShim.text));
    const rHaz = await RT.verwerkUniverseleVraag("Hoeveel mm buiten de las moet er op de film beoordeeld worden?");
    assert("Normvraag #6: HAZ / buiten de las min 10 mm", /10 mm/.test(stripTags(rHaz.text)) && /warmtebe/i.test(stripTags(rHaz.text)), stripTags(rHaz.text));
    const rSprong = await RT.verwerkUniverseleVraag("Mag ik een las met een grote wanddiktesprong in 1 opname schieten?");
    assert("Normvraag #7: wanddiktesprong -> dubbelfilm of aparte opnames", /dubbelfilm/i.test(stripTags(rSprong.text)), stripTags(rSprong.text));
    const rWarm = await RT.verwerkUniverseleVraag("Wat is de opwarmprocedure van een röntgenbuis?");
    assert("Normvraag #8: warm-up röntgenbuis tegen doorslag/arcing", /arcing|doorslag/i.test(stripTags(rWarm.text)), stripTags(rWarm.text));
    const rVast = await RT.verwerkUniverseleVraag("Wat moet ik doen als de gammabron vastzit en niet terug in de container draait?");
    assert("Normvraag #9: noodprocedure vastzittende gammabron -> HSQE alarmeren", /HSQE/i.test(stripTags(rVast.text)) && /afzetten/i.test(stripTags(rVast.text)) && /instructies/i.test(stripTags(rVast.text)), stripTags(rVast.text));

    // Slimme fallback bij onbekende vraag
    RT.resetGespreksGeheugen();
    const rFallback = await RT.verwerkUniverseleVraag("Hoe werkt de koffiemachine op de plant?");
    assert(
      "Slimme fallback toont eerlijke melding + Vraag insturen & Alle voorbeelden knoppen",
      /herken ik nog niet helemaal/i.test(stripTags(rFallback.text)) &&
        /meldFoutViaMail/.test(rFallback.text) &&
        /toggleVoorbeeldVragen/.test(rFallback.text),
      rFallback.text
    );

    // Yxlon smart -> Smart EVO 300DS ook synchroon in bron-dropdown (niet Yxlon 300)
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("Hoe breed is mijn stralingsbundel op 500 mm afstand met een Yxlon smart");
    const ddHtml = RT.geefBronDropdownHtml();
    assert(
      "Dropdown synchroon met 'Yxlon smart': selecteert Smart EVO (1.0 mm) i.p.v. Yxlon 300",
      /value="smart" selected/.test(ddHtml) && !/value="yxlon_300" selected/.test(ddHtml),
      ddHtml
    );

    // Bundelbreedte zonder bron: toont aparte Se-75 60° & 90° collimatoren + alle 6 bron-chips
    RT.resetGespreksGeheugen();
    const rBund95 = await RT.verwerkUniverseleVraag("hoe breed is mijn bundel op 95 cm");
    const tBund95 = stripTags(rBund95 && rBund95.text);
    assert(
      "Bundelbreedte 95 cm: toont aparte Se-75 60°/90° collimatoren + alle 6 bron-chips",
      /Se-75 smalle collimator \(60° rondom\)/.test(tBund95) &&
        /Se-75 brede collimator \(90° rondom\)/.test(tBund95) &&
        Array.isArray(rBund95.chips) &&
        rBund95.chips.includes("Yxlon 300") &&
        rBund95.chips.includes("Yxlon Smart") &&
        rBund95.chips.includes("Balteau Directional") &&
        rBund95.chips.includes("Rondstraler") &&
        rBund95.chips.includes("Se-75 smalle collimator") &&
        rBund95.chips.includes("Se-75 brede collimator"),
      tBund95 + " | chips: " + JSON.stringify(rBund95.chips)
    );
    const rBundSmal = await RT.verwerkUniverseleVraag("Se-75 smalle collimator", { isChip: true });
    const tBundSmal = stripTags(rBundSmal && rBundSmal.text);
    assert(
      "Bundelbreedte chip 'Se-75 smalle collimator' berekent 60° rondom (1097 mm op 950 mm)",
      /60° rondom/.test(tBundSmal) && /1097 mm/.test(tBundSmal),
      tBundSmal
    );
    const rBundRond = await RT.verwerkUniverseleVraag("Rondstraler", { isChip: true });
    const tBundRond = stripTags(rBundRond && rBundRond.text);
    assert(
      "Bundelbreedte chip 'Rondstraler' blijft in bundelbreedte en toont 360° x 40° (692 mm op 950 mm)",
      /Rondstraler/i.test(tBundRond) && /692 mm/.test(tBundRond),
      tBundRond
    );
    const rBund35P = await RT.verwerkUniverseleVraag("Balteau Ceram35P (rondstraler)", { isChip: true });
    const tBund35P = stripTags(rBund35P && rBund35P.text);
    const dd35P = RT.geefBronDropdownHtml();
    assert(
      "Balteau Ceram35P (rondstraler): 4 mm focus, 360° x 30° (509 mm op 950 mm) & dropdown synchroon",
      /Ceram35P/i.test(tBund35P) &&
        /30°/.test(tBund35P) &&
        /509 mm/.test(tBund35P) &&
        /360° panoramisch/i.test(tBund35P) &&
        RT.actiefGespreksGeheugen.brongrootte === 4 &&
        /value="balteau_ceram35p" selected/.test(dd35P),
      tBund35P + " | d=" + RT.actiefGespreksGeheugen.brongrootte
    );

    // Digitale radiografie: SNR vereisten & maximale verzadiging
    RT.resetGespreksGeheugen();
    const rSnr = await RT.verwerkUniverseleVraag("Wat zijn de SNR vereisten en maximale verzadiging voor digitale radiografie?");
    const tSnr = stripTags(rSnr && rSnr.text);
    assert(
      "Digitale radiografie SNR & verzadiging: toont < 90%, Onstream TA (50/70) & TB (80/100) en link naar snr.html",
      /90%/.test(tSnr) && /50/.test(tSnr) && /80/.test(tSnr) && /70/.test(tSnr) && /100/.test(tSnr) && /4 punten/.test(tSnr) && /snr\.html/.test(rSnr.text) && !/17636-2/.test(tSnr),
      tSnr
    );
    const rVerz = await RT.verwerkUniverseleVraag("hoeveel procent verzadiging mag ik hebben bij digitaal stralen?");
    const tVerz = stripTags(rVerz && rVerz.text);
    assert(
      "Vraag over maximale verzadiging geeft < 90% terug",
      /90%/.test(tVerz) && /verzadiging/i.test(tVerz),
      tVerz
    );

    // Afzetting vervolgvraag: "en zonder de loodplaat" wist ALLEEN lood en behoudt baksteenmuur!
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("Wat is het dosistempo als ik een afzetting heb van 90 meter met een extra loodplaat als afscherming en er zit een muur tussen van 25 cm baksteen. Ik heb een iridium van 60 curie");
    const rZonderLood = await RT.verwerkUniverseleVraag("en zonder de loodplaat");
    const tZonderLood = stripTags(rZonderLood && rZonderLood.text);
    assert(
      "Vervolgvraag 'en zonder de loodplaat' wist lood (0 mm) maar behoudt 25 cm baksteen",
      /25 cm \(250 mm\) baksteen/.test(tZonderLood) &&
        !/6 mm lood/.test(tZonderLood) &&
        RT.actiefGespreksGeheugen.pbMm === 0 &&
        RT.actiefGespreksGeheugen.baksteenMm === 250,
      tZonderLood + " | pb=" + RT.actiefGespreksGeheugen.pbMm + " bak=" + RT.actiefGespreksGeheugen.baksteenMm
    );
    const rZonderMuur = await RT.verwerkUniverseleVraag("en zonder de muur");
    const tZonderMuur = stripTags(rZonderMuur && rZonderMuur.text);
    assert(
      "Vervolgvraag 'en zonder de muur' wist baksteen (0 mm)",
      !/baksteen/i.test(tZonderMuur) && RT.actiefGespreksGeheugen.baksteenMm === 0,
      tZonderMuur
    );

    // Bron-diktegrenzen (EN ISO 17636-1 Tabel 2): Ja / Alleen met toestemming klant / Nee
    RT.resetGespreksGeheugen();
    const rSeKlant = await RT.verwerkUniverseleVraag("mag ik een 4 duimer van 6 dik met selenium schieten volgens klasse b?");
    const tSeKlant = stripTags(rSeKlant && rSeKlant.text);
    assert(
      "4 duimer 6 dik (12 mm doorstraald) met Se-75 Klasse B -> alleen toegestaan met toestemming van de klant",
      /alleen toegestaan met toestemming van de klant/i.test(tSeKlant) && /12 mm/.test(tSeKlant) && /14/.test(tSeKlant),
      tSeKlant
    );
    RT.resetGespreksGeheugen();
    const rSeJa = await RT.verwerkUniverseleVraag("mag ik een 4 duimer van 8 dik met selenium schieten volgens klasse b?");
    const tSeJa = stripTags(rSeJa && rSeJa.text);
    assert(
      "4 duimer 8 dik (16 mm doorstraald) met Se-75 Klasse B -> Ja, Se-75 is toegestaan",
      /Ja, Se-75 is toegestaan/i.test(tSeJa) && /16 mm/.test(tSeJa),
      tSeJa
    );
    RT.resetGespreksGeheugen();
    const rSeNee = await RT.verwerkUniverseleVraag("mag ik een 2 duimer van 2 dik met selenium schieten volgens klasse b?");
    const tSeNee = stripTags(rSeNee && rSeNee.text);
    assert(
      "2 duimer 2 dik (4 mm doorstraald) met Se-75 Klasse B -> Nee, Se-75 is niet toegestaan",
      /Nee, Se-75 is niet toegestaan/i.test(tSeNee) && /4 mm/.test(tSeNee),
      tSeNee
    );

    // Praktijk spraaktest: "2,5 duimer" (met komma) + "baltoerbuis" (Balteau 2.5 mm)
    RT.resetGespreksGeheugen();
    const r25Bal = await RT.verwerkUniverseleVraag("Wat is de minimale Focus op een 2,5 duimer als ik een baltoerbuis gebruik volgens klasse B");
    const t25Bal = stripTags(r25Bal && r25Bal.text);
    assert(
      "Spraak: '2,5 duimer' (76.1 mm, niet 5 duimer) + 'baltoerbuis' (Balteau 2.5 mm) berekent direct min FFD Klasse B",
      RT.actiefGespreksGeheugen.diameter === 76.1 &&
        RT.actiefGespreksGeheugen.brongrootte === 2.5 &&
        /76\.1/.test(t25Bal) &&
        !/141\.3/.test(t25Bal) &&
        /mm/.test(t25Bal),
      t25Bal + " | De=" + RT.actiefGespreksGeheugen.diameter + " d=" + RT.actiefGespreksGeheugen.brongrootte
    );

    // Visuele BKI-kaarten bij draadjes-vraag (EN & ASME)
    RT.resetGespreksGeheugen();
    const rBkiEn = await RT.verwerkUniverseleVraag("welk draadje moet ik zien bij een 6 duimer 6 dik volgens klasse B?");
    assert(
      "Draadjes-vraag EN: toont visuele BKI-kaarten (13 FE EN & 10 FE EN) met gehighlight draadje en positienummer",
      /rt-iqi-cards-wrapper/.test(rBkiEn.text) &&
        /13 FE EN/.test(rBkiEn.text) &&
        /10 FE EN/.test(rBkiEn.text) &&
        /rt-iqi-wire-wrapper highlighted/.test(rBkiEn.text) &&
        /e draadje/.test(rBkiEn.text),
      rBkiEn.text.slice(0, 300)
    );
    RT.resetGespreksGeheugen();
    const rBkiAsme = await RT.verwerkUniverseleVraag("welk draadje moet ik zien op een plaat van 10 mm wanddikte volgens ASME?");
    assert(
      "Draadjes-vraag ASME: toont visuele ASME BKI-kaart(en) (Set 1B) met gehighlight draadje en positienummer",
      /rt-iqi-cards-wrapper/.test(rBkiAsme.text) &&
        /asme-set/.test(rBkiAsme.text) &&
        /Set 1B/.test(rBkiAsme.text) &&
        /rt-iqi-wire-wrapper highlighted/.test(rBkiAsme.text),
      rBkiAsme.text.slice(0, 300)
    );

    // Praktijk spraaktest: "video" -> iridium, "Simon opname" -> onstream opname, "4 dik-mar" -> 4 duimer (114.3 mm)
    RT.resetGespreksGeheugen();
    const rSpraakOnstream = await RT.verwerkUniverseleVraag("kan ik een video gebruiken voor een Simon opname op een 4 dik-mar van 6 dik");
    const tSpraakOnstream = stripTags(rSpraakOnstream && rSpraakOnstream.text);
    assert(
      "Spraak: 'video' -> Ir-192, 'Simon opname' -> onstream opname, '4 dik-mar' -> 4 duimer (114.3 mm)",
      RT.actiefGespreksGeheugen.diameter === 114.3 &&
        RT.actiefGespreksGeheugen.wanddikte === 6 &&
        /Ir-192|Iridium/i.test(tSpraakOnstream) &&
        /Wmax|onstream/i.test(tSpraakOnstream),
      tSpraakOnstream + " | De=" + RT.actiefGespreksGeheugen.diameter + " wt=" + RT.actiefGespreksGeheugen.wanddikte
    );

    // Referentiekogel / referentiebol bij onstream
    RT.resetGespreksGeheugen();
    const rRefKogel = await RT.verwerkUniverseleVraag("Welke referentie kogel moet ik plaatsen op een onstream opname");
    const tRefKogel = stripTags(rRefKogel && rRefKogel.text);
    assert(
      "Referentiekogel onstream: toont 20 mm (Se-75), 30 mm (Ir-192) en 40 mm (Co-60)",
      /20 mm/.test(tRefKogel) && /30 mm/.test(tRefKogel) && /40 mm/.test(tRefKogel) && /Se-75/.test(tRefKogel) && /Ir-192/.test(tRefKogel) && /Co-60/.test(tRefKogel),
      tRefKogel
    );

    // Bundelgroote / bundelgrootte synoniem voor bundelbreedte
    RT.resetGespreksGeheugen();
    const rBundGroot = await RT.verwerkUniverseleVraag("wat is de bundelgroote op 1 m 25 focus met een balteau");
    const tBundGroot = stripTags(rBundGroot && rBundGroot.text);
    assert(
      "Bundelgroote (typfout) & bundelgrootte -> berekent bundelbreedte op 1250 mm met Balteau (910 mm / 1166 mm)",
      /910 mm/.test(tBundGroot) && /1166 mm/.test(tBundGroot) && /Balteau/i.test(tBundGroot),
      tBundGroot
    );

    // Maximale Curie bij vaste afzettingsafstand (omgekeerde afzettingsformule)
    RT.resetGespreksGeheugen();
    const rMaxCi = await RT.verwerkUniverseleVraag("hoeveel curie Selenium kan ik gebruiken als ik maximaal 10 meter kan afzetten");
    const tMaxCi = stripTags(rMaxCi && rMaxCi.text);
    assert(
      "Max Curie Se-75 op 10 m: toont max. 0.50 Curie (open) en max. 10.0 Curie (collimator)",
      /0\.50 Curie/.test(tMaxCi) && /10\.0 Curie/.test(tMaxCi) && /Se-75/.test(tMaxCi),
      tMaxCi
    );
    const rMaxCiPb = await RT.verwerkUniverseleVraag("en met 1 loodplaat");
    const tMaxCiPb = stripTags(rMaxCiPb && rMaxCiPb.text);
    assert(
      "Vervolgvraag 'en met 1 loodplaat' (6 mm Pb, 3 HVL Se-75 -> 8x): max. 4.00 Ci open / 80.1 Ci collimator",
      /4\.00 Curie/.test(tMaxCiPb) && /80\.1 Curie/.test(tMaxCiPb),
      tMaxCiPb
    );
    RT.resetGespreksGeheugen();
    const rMaxCiLeiding = await RT.verwerkUniverseleVraag("hoeveel curie selenium kan ik gebruiken als ik een 6 duimer van 6.3 ga schieten en maximaal 15 meter kan afzetting");
    const tMaxCiLeiding = stripTags(rMaxCiLeiding && rMaxCiLeiding.text);
    assert(
      "Max Curie Se-75 achter 6 duimer 6.3 mm (12.6 mm Fe, Opstelling 14/E) op 15 m: toont ook max. 6.46 Curie achter de leiding",
      RT.actiefGespreksGeheugen.diameter === 168.3 &&
        RT.actiefGespreksGeheugen.wanddikte === 6.3 &&
        /12\.6 mm staal/.test(tMaxCiLeiding) &&
        /6\.46 Curie/.test(tMaxCiLeiding) &&
        /Opstelling 14 \/ E/.test(tMaxCiLeiding),
      tMaxCiLeiding + " | wt=" + RT.actiefGespreksGeheugen.wanddikte
    );

    // Vervolgvraag mA*min behoudt focus- en filmverandering (80 -> 160 cm, D4 -> D5)
    RT.resetGespreksGeheugen();
    const rMa1 = await RT.verwerkUniverseleVraag("Ik heb 7 mA*min op 80 focus op d4, ik sta op 160 focus met d5 en gebruik 5 ma");
    const tMa1 = stripTags(rMa1 && rMa1.text);
    assert(
      "mA*min met focus- en filmverandering (7 mA*min, 80->160, D4->D5, 5 mA) -> 3m 22s",
      /3m 22s/.test(tMa1) && /4\.00x/.test(tMa1) && /0\.60x/.test(tMa1),
      tMa1
    );
    const rMa2 = await RT.verwerkUniverseleVraag("En als ik 7.5 mA*min heb");
    const tMa2 = stripTags(rMa2 && rMa2.text);
    assert(
      "Vervolgvraag 'En als ik 7.5 mA*min heb' behoudt 80->160 focus en D4->D5 -> 3m 36s",
      /3m 36s/.test(tMa2) && /80 naar 160 cm FFD/.test(tMa2) && /D4 naar D5/.test(tMa2),
      tMa2
    );

    // Grote DN-maten zoals DN1500 herkennen
    RT.resetGespreksGeheugen();
    const rDn1500 = await RT.verwerkUniverseleVraag("hoeveel films heb ik nodig voor een DN1500 centraal");
    const tDn1500 = stripTags(rDn1500 && rDn1500.text);
    assert(
      "DN1500 centraal herkent 1524 mm en berekent aantal panoramische films",
      RT.actiefGespreksGeheugen.diameter === 1524 && /DN 1500 \(1524 mm\)/.test(tDn1500) && /12 film\(s\)/i.test(tDn1500),
      tDn1500 + " | d=" + RT.actiefGespreksGeheugen.diameter
    );

    // Spraakherkenning praktijkvoorbeelden: schatje 80, Strada + straks wel 40 + crisy, chrysalania
    RT.resetGespreksGeheugen();
    const rSchatje = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("Hoe lang moet ik stralen op een 5 duimer schatje 80 met het selenium van 30 Curie"));
    const tSchatje = stripTags(rSchatje && rSchatje.text);
    assert(
      "Spraak '5 duimer schatje 80 met het selenium van 30 Curie' -> herkent Schedule 80 (9.53 mm) en berekent stralingstijd",
      RT.actiefGespreksGeheugen.wanddikte === 9.53 && /Stralingstijd voor 5 duimer/.test(tSchatje) && /D4:/.test(tSchatje),
      tSchatje + " | wt=" + RT.actiefGespreksGeheugen.wanddikte
    );

    RT.resetGespreksGeheugen();
    const rCrisy = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("Hoe lang moet ik Strada Als ik om 12 duimer straks wel 40 Centraal wil schieten met een 25 crisy selenium"));
    const tCrisy = stripTags(rCrisy && rCrisy.text);
    assert(
      "Spraak 'Strada ... 12 duimer straks wel 40 Centraal ... 25 crisy selenium' -> berekent stralingstijd (25 Ci Se-75, Sch 40)",
      RT.actiefGespreksGeheugen.wanddikte === 10.31 && RT.actiefGespreksGeheugen.activiteit === 25 && /Stralingstijd voor 12 duimer/.test(tCrisy),
      tCrisy + " | wt=" + RT.actiefGespreksGeheugen.wanddikte + " | ci=" + RT.actiefGespreksGeheugen.activiteit
    );

    RT.resetGespreksGeheugen();
    const rChrys = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("Ik ga maar 12 duimer schedule 40 Hoe lang is dat stralen met 25 chrysalania"));
    const tChrys = stripTags(rChrys && rChrys.text);
    assert(
      "Spraak '25 chrysalania' -> herkent 25 Curie selenium en berekent stralingstijd voor 12 duimer Sch 40",
      RT.actiefGespreksGeheugen.bronType === "Se75" && RT.actiefGespreksGeheugen.activiteit === 25 && /Stralingstijd voor 12 duimer/.test(tChrys),
      tChrys + " | bron=" + RT.actiefGespreksGeheugen.bronType + " | ci=" + RT.actiefGespreksGeheugen.activiteit
    );

    // DWSI zonder bron: mag niet stilzwijgend uitgaan van Se-75/Ir-192 (De+15), maar vraagt om focus met beide bron-chips
    RT.resetGespreksGeheugen();
    const rOpn1 = await RT.verwerkUniverseleVraag("Hoeveel opnames moet ik maken op een 4 duimer van 3 dik volgens klasse b");
    const rOpn2 = await RT.verwerkUniverseleVraag("DWSI");
    const tOpn2 = stripTags(rOpn2 && rOpn2.text);
    assert(
      "DWSI zonder bron vraagt om FFD en toont chips voor Se-75/Ir-192 (129 mm) en Röntgenbuis (264 mm)",
      /129 mm/.test(tOpn2) &&
        /264 mm/.test(tOpn2) &&
        !/Minimaal aantal opnames/.test(tOpn2) &&
        Array.isArray(rOpn2.chips) &&
        rOpn2.chips.includes("Se-75 / Ir-192 (129 mm FFD)") &&
        rOpn2.chips.includes("Röntgenbuis (264 mm FFD)"),
      tOpn2 + " | chips=" + JSON.stringify(rOpn2.chips)
    );
    const rOpnXray = await RT.verwerkUniverseleVraag("Röntgenbuis (264 mm FFD)", { isChip: true });
    const tOpnXray = stripTags(rOpnXray && rOpnXray.text);
    assert(
      "Chip 'Röntgenbuis (264 mm FFD)' op 4 duimer 3 dik EN-B -> 6 opnames",
      /6 opnames/.test(tOpnXray) && /264 mm/.test(tOpnXray),
      tOpnXray
    );
    RT.resetGespreksGeheugen();
    await RT.verwerkUniverseleVraag("Hoeveel opnames moet ik maken op een 4 duimer van 3 dik volgens klasse b");
    await RT.verwerkUniverseleVraag("DWSI");
    const rOpnGamma = await RT.verwerkUniverseleVraag("Se-75 / Ir-192 (129 mm FFD)", { isChip: true });
    const tOpnGamma = stripTags(rOpnGamma && rOpnGamma.text);
    assert(
      "Chip 'Se-75 / Ir-192 (129 mm FFD)' op 4 duimer 3 dik EN-B -> 5 opnames",
      /5 opnames/.test(tOpnGamma) && /129 mm/.test(tOpnGamma),
      tOpnGamma
    );

    // Audit-aanscherpingen (v98): geen gevaarlijke stille aannames meer
    // 1. Röntgenbuis standaard 3.0 mm + chips om te wisselen
    RT.resetGespreksGeheugen();
    const rXray3 = await RT.verwerkUniverseleVraag("wat is de minimale ffd op een plaat van 10 dik met een röntgenbuis volgens klasse b");
    const tXray3 = stripTags(rXray3 && rXray3.text);
    assert(
      "1. Röntgenbuis zonder type gebruikt standaard 3.0 mm focus + toont buis-chips",
      /3 mm|3\.0 mm/.test(tXray3) &&
        /standaard 3\.0 mm focus voor röntgenbuis/i.test(tXray3) &&
        Array.isArray(rXray3.chips) &&
        rXray3.chips.includes("Smart EVO (1.0 mm)") &&
        rXray3.chips.includes("Balteau (2.5 mm)"),
      tXray3 + " | chips=" + JSON.stringify(rXray3.chips)
    );

    // 2. Onstream zonder klasse -> standaard TA (consequent) + duidelijk vermeld + chip Klasse TB
    RT.resetGespreksGeheugen();
    const rOnsTa = await RT.verwerkUniverseleVraag("wat is de minimale onstream ffd voor een 6 duimer met 3 mm focus");
    const tOnsTa = stripTags(rOnsTa && rOnsTa.text);
    assert(
      "2. Onstream zonder klasse gebruikt standaard Klasse TA + vermeldt dit + chip Klasse TB",
      /Klasse TA \(standaard aangenomen\)/i.test(tOnsTa) &&
        Array.isArray(rOnsTa.chips) &&
        rOnsTa.chips.includes("Klasse TB"),
      tOnsTa + " | chips=" + JSON.stringify(rOnsTa.chips)
    );

    // 3. Bronverval zonder isotoop -> vraagt eerst welk type bron
    RT.resetGespreksGeheugen();
    const rVervalVraag = await RT.verwerkUniverseleVraag("ik heb een bron van 30 curie, hoeveel curie is dat over 60 dagen");
    const tVervalVraag = stripTags(rVervalVraag && rVervalVraag.text);
    assert(
      "3. Bronverval zonder isotoop vraagt eerst welk type bron (Se-75 / Ir-192 / Co-60)",
      /Welk type bron/i.test(tVervalVraag) &&
        Array.isArray(rVervalVraag.chips) &&
        rVervalVraag.chips.includes("Se-75") &&
        rVervalVraag.chips.includes("Ir-192"),
      tVervalVraag + " | chips=" + JSON.stringify(rVervalVraag.chips)
    );

    // 4. BKI-draadje zonder opstelling -> toont alle 3 opties (SWSI, DWDI, DWSI)
    RT.resetGespreksGeheugen();
    const rBki3 = await RT.verwerkUniverseleVraag("welk draadje moet ik zien bij 8 mm dik volgens klasse b");
    const tBki3 = stripTags(rBki3 && rBki3.text);
    assert(
      "4. BKI-draadje zonder opstelling toont alle 3 opties: SWSI, DWDI en DWSI + chips",
      /SWSI/.test(tBki3) &&
        /DWDI/.test(tBki3) &&
        /DWSI/.test(tBki3) &&
        Array.isArray(rBki3.chips) &&
        rBki3.chips.includes("SWSI") &&
        rBki3.chips.includes("DWDI") &&
        rBki3.chips.includes("DWSI"),
      tBki3 + " | chips=" + JSON.stringify(rBki3.chips)
    );

    // 5. Focus- & filmverandering default 80 cm & D4 met duidelijke aanname-vermelding
    RT.resetGespreksGeheugen();
    const rFocAanname = await RT.verwerkUniverseleVraag("ik straal 2 minuten, hoelang op 120 cm focus naar D5");
    const tFocAanname = stripTags(rFocAanname && rFocAanname.text);
    assert(
      "5. Focusverandering zonder beginfocus/film neemt 80 cm & D4 aan en vermeldt dit duidelijk",
      /aanname: beginfocus 80 cm/i.test(tFocAanname) &&
        /aanname: beginfilm D4/i.test(tFocAanname) &&
        /D4 naar D5/.test(tFocAanname),
      tFocAanname
    );

    // 6. Excentrische opstelling zonder brontype -> vraagt welk brontype
    RT.resetGespreksGeheugen();
    const rExc = await RT.verwerkUniverseleVraag("mag ik een 12 duimer van 8 dik excentrisch schieten met 3 mm brongrootte volgens klasse b");
    const tExc = stripTags(rExc && rExc.text);
    assert(
      "6. Excentrische opstelling zonder brontype vraagt eerst gammabron vs röntgenbuis",
      /brontype/i.test(tExc) &&
        /offset 10 mm/i.test(tExc) &&
        /offset 170 mm/i.test(tExc) &&
        Array.isArray(rExc.chips) &&
        rExc.chips.includes("Gammabron (Se-75 / Ir-192)") &&
        rExc.chips.includes("Röntgenbuis (Balteau / Yxlon)"),
      tExc + " | chips=" + JSON.stringify(rExc.chips)
    );

    // 7. Lasfout niet herkend met bekende wanddikte -> toont gaspit + melding + chips voor andere lasfouten
    RT.resetGespreksGeheugen();
    const rLasFallback = await RT.verwerkUniverseleVraag("wat is de acceptatie norm voor een onbekende lasfout bij 10 mm dik");
    const tLasFallback = stripTags(rLasFallback && rLasFallback.text);
    assert(
      "7. Lasfout fallback toont Gaspit (2011) met melding + chips voor andere lasfouten",
      /Type lasfout niet herkend/i.test(tLasFallback) &&
        /Gaspit/i.test(tLasFallback) &&
        Array.isArray(rLasFallback.chips) &&
        rLasFallback.chips.includes("Slakinsluitsel (301)") &&
        rLasFallback.chips.includes("Bindingsfout (401)") &&
        rLasFallback.chips.includes("Scheur (100)"),
      tLasFallback + " | chips=" + JSON.stringify(rLasFallback.chips)
    );

    // 8. Schietkaart zonder volledige info -> vraagt alle ontbrekende gegevens uit
    RT.resetGespreksGeheugen();
    const rKaart = await RT.verwerkUniverseleVraag("maak een schietkaart voor een 6 duimer van 7.1 dik");
    const tKaart = stripTags(rKaart && rKaart.text);
    assert(
      "8. Schietkaart zonder norm en bron vraagt ontbrekende gegevens uit i.p.v. te gokken",
      /norm \/ kwaliteitsklasse/i.test(tKaart) &&
        /bron of röntgenbuis/i.test(tKaart) &&
        !/Vereist BKI draadje/i.test(tKaart),
      tKaart
    );

    // 9. KV-regel zonder enkel/dubbelwand -> toont beide kV-waardes
    RT.resetGespreksGeheugen();
    const rKvBeide = await RT.verwerkUniverseleVraag("hoeveel kv mag ik bij 10 mm dik");
    const tKvBeide = stripTags(rKvBeide && rKvBeide.text);
    assert(
      "9. KV-regel zonder enkel/dubbelwand toont zowel enkelwand (180 kV) als dubbelwand (260 kV)",
      /Enkelwandig.*180 kV/i.test(tKvBeide) && /Dubbelwandig.*260 kV/i.test(tKvBeide),
      tKvBeide
    );

    // Aan elkaar geschreven schedule zoals "dn50 sch10s" -> geeft wanddikte terug en geen 10s stralingstijd
    RT.resetGespreksGeheugen();
    const rSch10s = await RT.verwerkUniverseleVraag("Wat is de wanddikte van een dn50 sch10s");
    const tSch10s = stripTags(rSch10s && rSch10s.text);
    assert(
      "Aan elkaar geschreven 'dn50 sch10s' geeft wanddikte (2.77 mm) en parset '10s' niet als 10 seconden",
      /2\.77 mm/.test(tSch10s) &&
        /10S/i.test(tSch10s) &&
        RT.actiefGespreksGeheugen.focusBegintijdSec === null,
      tSch10s + " | tijd=" + RT.actiefGespreksGeheugen.focusBegintijdSec
    );
  }

  // 4. Multi-Turn Geheugen, Bron-Dropdown & Chip-Flows
  {
    RT.resetGespreksGeheugen();
    const r1 = await RT.verwerkUniverseleVraag(RT.corrigeerSpraakTekst("wat is de wanddikte van een 8 duiker schedule 10s"));
    const t1 = stripTags(r1 && r1.text);
    assert("Flow Schedule 10S", /3\.76 mm/.test(t1) && Array.isArray(r1.chips) && r1.chips.includes("Stralingstijd"), t1);

    RT.selecteerBronUitDropdown("bron_97969M");
    const r2 = await RT.verwerkUniverseleVraag("Stralingstijd", { isChip: true });
    const t2 = stripTags(r2 && r2.text);
    assert("Flow Chip Stralingstijd na bronwissel", /Stralingstijd voor/i.test(t2) && !/ASME B36\.10M/i.test(t2), t2);

    const r3 = await RT.verwerkUniverseleVraag("400 mm FFD", { isChip: true });
    const t3 = stripTags(r3 && r3.text);
    assert("Flow Chip 400 mm FFD", /Stralingstijd voor/i.test(t3) && /D4:/i.test(t3) && /D5:/i.test(t3), t3);
  }

  // 5. Antwoordgeschiedenis & Prullenbak-Reset
  {
    RT.resetGespreksGeheugen();
    const respEl = elMap["rt-ai-response"];

    elMap["rt-ai-input"].value = "halveringstijd van selenium";
    RT.verstuurTekst();
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const count1 = (respEl.innerHTML.match(/rt-ai-history-entry/g) || []).length;

    elMap["rt-ai-input"].value = "wat is de hvl van iridium";
    RT.verstuurTekst();
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const count2 = (respEl.innerHTML.match(/rt-ai-history-entry/g) || []).length;
    const scrolledToStartOfLatest = respEl.scrollTop === 112;
    assert("Geschiedenis bewaart eerdere antwoorden", count1 === 1 && count2 === 2 && respEl.innerHTML.includes("Selenium-75") && respEl.innerHTML.includes("Iridium-192"), `c1=${count1}, c2=${count2}`);
    assert("Geschiedenis springt naar het begin van het laatste antwoord", scrolledToStartOfLatest, `scrollTop=${respEl.scrollTop}`);
    assert("UI exporteert openAfbeeldingZoom voor vergrootglas/inzoomen", typeof RT.openAfbeeldingZoom === "function");

    RT.resetGespreksGeheugen();
    const afterReset = respEl.innerHTML;
    const countReset = (afterReset.match(/rt-ai-history-entry/g) || []).length;
    assert("Prullenbak-reset wist geschiedenis", countReset === 0 && afterReset.includes("Stel je vraag") && respEl.scrollTop === 0, `count=${countReset}`);

    context.innerWidth = 1200;
    const htmlPc = RT.genereerStartSchermHtml();
    const countPc = (htmlPc.match(/rt-ai-start-example-item/g) || []).length;
    context.innerWidth = 390;
    const htmlMob = RT.genereerStartSchermHtml();
    const countMob = (htmlMob.match(/rt-ai-start-example-item/g) || []).length;
    assert("Startscherm toont 5 random vragen op PC en 2 op mobiel met minimalistisch icoon", countPc === 5 && countMob === 2 && htmlPc.includes("rt-ai-start-example-icon"), `pc=${countPc}, mob=${countMob}`);
  }

  // 6. TTS Kernantwoord
  {
    RT.resetGespreksGeheugen();
    const rMin = await RT.verwerkUniverseleVraag("Wat is de minimale ffd op een 2 duimer volgens klasse b met een selenium?");
    assert("TTS MinFFD", RT.maakKorteSpraakTekst(rMin.text) === "Minimaal 75,2 centimeter", RT.maakKorteSpraakTekst(rMin.text));

    RT.resetGespreksGeheugen();
    const rBki = await RT.verwerkUniverseleVraag("welk draadje voor 10 mm dik op een plaat volgens klasse b");
    assert("TTS BKI draadje", RT.maakKorteSpraakTekst(rBki.text) === "Vereist draadje: W 14", RT.maakKorteSpraakTekst(rBki.text));

    RT.resetGespreksGeheugen();
    const rFoc = await RT.verwerkUniverseleVraag("ik straal 2 minuten op 500 mm, hoelang moet ik stralen op 700 mm");
    assert("TTS Focusverandering", RT.maakKorteSpraakTekst(rFoc.text) === "Uiteindelijke stralingstijd: 3 minuten en 55 seconden", RT.maakKorteSpraakTekst(rFoc.text));
  }

  console.log(`RADI Testsuite: ${passed} passed, ${failed} failed (totaal ${passed + failed})`);
  process.exit(failed ? 1 : 0);
})();
