/**
 * كتالوج الأدوية الشائعة في طب الأسنان + وصفات جاهزة (دوال وبيانات نقية، بلا React ولا مخازن).
 * الجرعات تُختار حسب عمر المريض (تقريبية من سنة الميلاد) وتبقى قابلة للتعديل الكامل من الطبيب.
 * هذا مساعد للتذكير والتسريع فقط: الوزن والمستحضر المتوفر والحالة الخاصة قرار الطبيب.
 * فحص التداخلات والبدائل في rxSafety.ts.
 */

export type RxClass =
  | "penicillin"
  | "lincosamide"
  | "macrolide"
  | "nitroimidazole"
  | "nsaid"
  | "paracetamol"
  | "antiseptic"
  | "rinse"
  | "azole"
  | "antifungal"
  | "steroid"
  | "antiviral"
  | "desens";

/** نظام جرعة لفئة عمرية: from شاملة وto غير شاملة (بالسنوات) */
export type Regimen = { from: number; to: number; drug: string; dosage: string; note?: string };

export type CatalogDrug = {
  id: string;
  cls: RxClass;
  /** اسم قصير للزر */
  label: string;
  /** مطابقة اسم الدواء المكتوب (بعد norm من alerts.ts) */
  match: RegExp;
  regimens: Regimen[];
  /** سبب عدم توفر نظام لعمر المريض */
  noRegimen: string;
  /** بدائل مرتّبة (معرّفات) تُعرض عند وجود تحذير */
  alts: string[];
  /** تعليمة قصيرة للمريض تُضاف لتعليمات الوصفة */
  instruction?: string;
};

const ANY = 200;
const ABX_END = "أكمل المضاد الحيوي حتى نهاية المدة حتى لو زال الألم.";
const FOOD = "يؤخذ مضاد الالتهاب بعد الطعام.";

export const CATALOG: CatalogDrug[] = [
  {
    id: "amoxicillin",
    cls: "penicillin",
    label: "أموكسيسيلين",
    match: /اموكسي|amoxi/,
    noRegimen: "",
    alts: ["augmentin", "clindamycin", "azithromycin"],
    instruction: ABX_END,
    regimens: [
      { from: 0, to: 1, drug: "أموكسيسيلين Amoxicillin 125 ملغ/5 مل شراب", dosage: "125 ملغ (5 مل) كل 8 ساعات × 5 أيام", note: "عدّل حسب الوزن" },
      { from: 1, to: 5, drug: "أموكسيسيلين Amoxicillin 250 ملغ/5 مل شراب", dosage: "250 ملغ (5 مل) كل 8 ساعات × 5 أيام" },
      { from: 5, to: 12, drug: "أموكسيسيلين Amoxicillin 250 ملغ/5 مل شراب", dosage: "500 ملغ (10 مل) كل 8 ساعات × 5 أيام", note: "تحقّق من الوزن" },
      { from: 12, to: ANY, drug: "أموكسيسيلين Amoxicillin 500 ملغ كبسولة", dosage: "كبسولة 500 ملغ كل 8 ساعات × 5 أيام (حتى 7 عند الحاجة)" },
    ],
  },
  {
    id: "augmentin",
    cls: "penicillin",
    label: "أوغمنتين",
    match: /اوغمنتين|اوغمانتين|augmentin|clavulan|كلافولان|كلاموكس|كلافوكس|co-?amox/,
    noRegimen: "",
    alts: ["amoxicillin", "clindamycin", "azithromycin"],
    instruction: ABX_END,
    regimens: [
      {
        from: 0,
        to: 12,
        drug: "أوغمنتين Augmentin (أموكسيسيلين/كلافولانيك) 457 ملغ/5 مل معلّق",
        dosage: "25–45 ملغ/كغ/يوم من الأموكسيسيلين مقسّمة كل 12 ساعة × 5 أيام",
        note: "احسب حسب وزن الطفل",
      },
      { from: 12, to: ANY, drug: "أوغمنتين Augmentin (أموكسيسيلين/كلافولانيك) 1 غ قرص", dosage: "قرص 1 غ كل 12 ساعة بعد الأكل × 5 أيام" },
    ],
  },
  {
    id: "clindamycin",
    cls: "lincosamide",
    label: "كليندامايسين",
    match: /كليندا|clinda|dalacin|داليسين|دالاسين/,
    noRegimen: "",
    alts: ["amoxicillin", "augmentin", "azithromycin"],
    instruction: "أوقف كليندامايسين وراجعنا عند ظهور إسهال شديد أو دموي. " + ABX_END,
    regimens: [
      { from: 0, to: 12, drug: "كليندامايسين Clindamycin معلّق/كبسولات", dosage: "3–6 ملغ/كغ كل 6 ساعات × 5 أيام", note: "احسب حسب وزن الطفل" },
      { from: 12, to: ANY, drug: "كليندامايسين Clindamycin 300 ملغ كبسولة", dosage: "كبسولة 300 ملغ كل 6–8 ساعات مع كأس ماء كامل × 5 أيام" },
    ],
  },
  {
    id: "azithromycin",
    cls: "macrolide",
    label: "أزيثروميسين",
    match: /ازيثرو|ازيترو|azithro|zithromax|زيثروماكس/,
    noRegimen: "",
    alts: ["amoxicillin", "clindamycin", "augmentin"],
    instruction: ABX_END,
    regimens: [
      { from: 0, to: 12, drug: "أزيثروميسين Azithromycin 200 ملغ/5 مل معلّق", dosage: "10 ملغ/كغ مرة يوميًا × 3 أيام (الأقصى 500 ملغ)", note: "احسب حسب وزن الطفل" },
      { from: 12, to: ANY, drug: "أزيثروميسين Azithromycin 500 ملغ قرص", dosage: "قرص 500 ملغ مرة يوميًا × 3 أيام" },
    ],
  },
  {
    id: "metronidazole",
    cls: "nitroimidazole",
    label: "ميترونيدازول",
    match: /ميترونيدازول|metronidazole|فلاجيل|flagyl/,
    noRegimen: "دون سنة: الجرعة بالوزن فقط، قرّرها الطبيب يدويًا.",
    alts: ["clindamycin", "augmentin", "amoxicillin"],
    instruction: "تجنّب الكحول أثناء ميترونيدازول وحتى 48 ساعة بعده. " + ABX_END,
    regimens: [
      { from: 1, to: 3, drug: "ميترونيدازول Metronidazole 200 ملغ/5 مل معلّق", dosage: "50 ملغ (1.25 مل) كل 8 ساعات × 3–5 أيام" },
      { from: 3, to: 7, drug: "ميترونيدازول Metronidazole 200 ملغ/5 مل معلّق", dosage: "100 ملغ (2.5 مل) كل 12 ساعة × 3–5 أيام" },
      { from: 7, to: 10, drug: "ميترونيدازول Metronidazole 200 ملغ/5 مل معلّق", dosage: "100 ملغ (2.5 مل) كل 8 ساعات × 3–5 أيام" },
      { from: 10, to: 15, drug: "ميترونيدازول Metronidazole 200 ملغ/5 مل معلّق", dosage: "200 ملغ (5 مل) كل 8 ساعات × 3–5 أيام" },
      { from: 15, to: ANY, drug: "ميترونيدازول Metronidazole 400 ملغ قرص", dosage: "قرص 400 ملغ كل 8 ساعات بعد الأكل × 3–5 أيام" },
    ],
  },
  {
    id: "ibuprofen",
    cls: "nsaid",
    label: "إيبوبروفين",
    match: /ايبوبروفين|بروفين|ibuprofen|brufen/,
    noRegimen: "دون سنة: يُفضَّل الباراسيتامول.",
    alts: ["paracetamol", "diclofenac"],
    instruction: FOOD,
    regimens: [
      { from: 1, to: 4, drug: "إيبوبروفين Ibuprofen 100 ملغ/5 مل شراب", dosage: "100 ملغ (5 مل) كل 8 ساعات بعد الطعام عند اللزوم × 3 أيام" },
      { from: 4, to: 7, drug: "إيبوبروفين Ibuprofen 100 ملغ/5 مل شراب", dosage: "150 ملغ (7.5 مل) كل 8 ساعات بعد الطعام عند اللزوم × 3 أيام" },
      { from: 7, to: 10, drug: "إيبوبروفين Ibuprofen 100 ملغ/5 مل شراب", dosage: "200 ملغ (10 مل) كل 8 ساعات بعد الطعام عند اللزوم × 3 أيام" },
      { from: 10, to: 12, drug: "إيبوبروفين Ibuprofen 100 ملغ/5 مل شراب", dosage: "300 ملغ (15 مل) كل 8 ساعات بعد الطعام عند اللزوم × 3 أيام" },
      { from: 12, to: ANY, drug: "إيبوبروفين Ibuprofen 400 ملغ قرص", dosage: "قرص 400 ملغ كل 8 ساعات بعد الطعام عند اللزوم × 3–5 أيام (الأقصى 1200 ملغ/يوم)" },
    ],
  },
  {
    id: "diclofenac",
    cls: "nsaid",
    label: "ديكلوفيناك",
    match: /ديكلوفيناك|فولتارين|كاتافلام|diclofenac|voltaren|cataflam/,
    noRegimen: "دون 14 سنة: لا يُنصح به، استعمل الإيبوبروفين أو الباراسيتامول.",
    alts: ["paracetamol", "ibuprofen"],
    instruction: FOOD,
    regimens: [{ from: 14, to: ANY, drug: "ديكلوفيناك Diclofenac 50 ملغ قرص", dosage: "قرص 50 ملغ كل 8 ساعات بعد الطعام عند اللزوم × 3 أيام (الأقصى 150 ملغ/يوم)" }],
  },
  {
    id: "paracetamol",
    cls: "paracetamol",
    label: "باراسيتامول",
    match: /باراسيتامول|بنادول|paracetamol|acetaminophen|panadol|tylenol/,
    noRegimen: "",
    alts: ["ibuprofen", "diclofenac"],
    instruction: "لا تتجاوز الجرعة اليومية القصوى من الباراسيتامول ولا تجمعه مع دواء آخر يحتوي عليه.",
    regimens: [
      { from: 0, to: 2, drug: "باراسيتامول Paracetamol 120 ملغ/5 مل شراب", dosage: "120 ملغ (5 مل) كل 6 ساعات عند اللزوم (15 ملغ/كغ، الأقصى 4 جرعات/يوم)", note: "دون 6 أشهر: 60 ملغ فقط" },
      { from: 2, to: 4, drug: "باراسيتامول Paracetamol 120 ملغ/5 مل شراب", dosage: "180 ملغ (7.5 مل) كل 6 ساعات عند اللزوم (الأقصى 4 جرعات/يوم)" },
      { from: 4, to: 6, drug: "باراسيتامول Paracetamol 120 ملغ/5 مل شراب", dosage: "240 ملغ (10 مل) كل 6 ساعات عند اللزوم (الأقصى 4 جرعات/يوم)" },
      { from: 6, to: 8, drug: "باراسيتامول Paracetamol 120 ملغ/5 مل شراب", dosage: "240 ملغ (10 مل) كل 6 ساعات عند اللزوم (الأقصى 4 جرعات/يوم)" },
      { from: 8, to: 10, drug: "باراسيتامول Paracetamol 120 ملغ/5 مل شراب", dosage: "360 ملغ (15 مل) كل 6 ساعات عند اللزوم (الأقصى 4 جرعات/يوم)" },
      { from: 10, to: 16, drug: "باراسيتامول Paracetamol 500 ملغ قرص", dosage: "قرص 500 ملغ كل 6 ساعات عند اللزوم (الأقصى 4 أقراص/يوم)" },
      { from: 16, to: ANY, drug: "باراسيتامول Paracetamol 500 ملغ قرص", dosage: "قرص إلى قرصين (500–1000 ملغ) كل 6–8 ساعات عند اللزوم (الأقصى 4 غ/يوم)" },
    ],
  },
  {
    id: "chlorhexidine",
    cls: "antiseptic",
    label: "غسول كلورهيكسيدين",
    match: /كلورهكسيدين|كلورهيكسيدين|كلورهكسدين|chlorhex|corsodyl|هيكسيتول|hexitol/,
    noRegimen: "دون 6 سنوات: خطر البلع، استعمل التنظيف الميكانيكي.",
    alts: ["saltwater", "benzydamine"],
    instruction: "بعد غسول كلورهيكسيدين لا تأكل ولا تشرب 30 دقيقة؛ قد يلوّن الأسنان مؤقتًا. يُبدأ بعد القلع بـ24 ساعة.",
    regimens: [{ from: 6, to: ANY, drug: "غسول كلورهيكسيدين Chlorhexidine 0.12%", dosage: "15 مل غرغرة دقيقة كل 12 ساعة ثم يُبصَق × 7–14 يومًا" }],
  },
  {
    id: "saltwater",
    cls: "rinse",
    label: "ماء وملح دافئ",
    match: /محلول ملح|ماء وملح|ماء ملح|salt/,
    noRegimen: "دون 6 سنوات: لا غرغرة، يُنظَّف بالشاش.",
    alts: ["chlorhexidine", "benzydamine"],
    regimens: [{ from: 6, to: ANY, drug: "محلول ملحي دافئ للغرغرة", dosage: "نصف ملعقة صغيرة ملح في كأس ماء دافئ، غرغرة 3–4 مرات يوميًا × 5–7 أيام" }],
  },
  {
    id: "benzydamine",
    cls: "antiseptic",
    label: "بينزيدامين (تانتوم)",
    match: /بينزيدامين|بنزيدامين|benzydamine|tantum|تانتوم/,
    noRegimen: "دون 12 سنة: غير مناسب، استعمل الماء والملح للأكبر من 6.",
    alts: ["saltwater", "chlorhexidine"],
    regimens: [{ from: 12, to: ANY, drug: "بينزيدامين Benzydamine 0.15% غسول (Tantum Verde)", dosage: "15 مل غرغرة 3 مرات يوميًا ثم يُبصَق × 5–7 أيام" }],
  },
  {
    id: "nystatin",
    cls: "antifungal",
    label: "نيستاتين",
    match: /نيستاتين|نستاتين|nystatin|mycostatin/,
    noRegimen: "",
    alts: ["fluconazole"],
    instruction: "احتفظ بالنيستاتين في الفم دقيقة قبل البلع، وانقع الجهاز المتحرك ليلًا.",
    regimens: [{ from: 0, to: ANY, drug: "نيستاتين Nystatin 100,000 وحدة/مل معلّق فموي", dosage: "1 مل (إلى 5 مل للبالغ) 4 مرات يوميًا بعد الأكل × 7 أيام، ويُكمل يومين بعد الشفاء" }],
  },
  {
    id: "fluconazole",
    cls: "azole",
    label: "فلوكونازول",
    match: /فلوكونازول|fluconazole|diflucan|ديفلوكان/,
    noRegimen: "",
    alts: ["nystatin"],
    regimens: [
      { from: 0, to: 12, drug: "فلوكونازول Fluconazole معلّق", dosage: "3 ملغ/كغ مرة يوميًا × 7 أيام", note: "احسب حسب وزن الطفل" },
      { from: 12, to: ANY, drug: "فلوكونازول Fluconazole 50 ملغ كبسولة", dosage: "كبسولة 50 ملغ مرة يوميًا × 7–14 يومًا" },
    ],
  },
  {
    id: "triamcinolone",
    cls: "steroid",
    label: "تريامسينولون (معجون فموي)",
    match: /تريامسينولون|triamcinolone|kenalog|كينالوج/,
    noRegimen: "",
    alts: ["benzydamine", "saltwater"],
    instruction: "جفّف القرحة بالشاش ثم ضع طبقة رقيقة جدًا من المعجون دون فرك.",
    regimens: [{ from: 0, to: ANY, drug: "تريامسينولون Triamcinolone 0.1% معجون فموي (Kenalog in Orabase)", dosage: "طبقة رقيقة على القرحة 2–4 مرات يوميًا (بعد الوجبات وعند النوم) × 5–7 أيام" }],
  },
  {
    id: "aciclovir",
    cls: "antiviral",
    label: "أسيكلوفير كريم",
    match: /اسيكلوفير|اسايكلوفير|aciclovir|acyclovir|zovirax|زوفيراكس/,
    noRegimen: "",
    alts: [],
    instruction: "ابدأ الكريم عند أول إحساس بالوخز أو الحرقة.",
    regimens: [{ from: 0, to: ANY, drug: "أسيكلوفير Aciclovir 5% كريم", dosage: "يُدهَن على الشفة 5 مرات يوميًا (كل 4 ساعات) × 5 أيام" }],
  },
  {
    id: "desens",
    cls: "desens",
    label: "معجون الحساسية",
    match: /حساسيه? الاسنان|sensodyne|سنسوداين|نترات البوتاسيوم|desensit/,
    noRegimen: "",
    alts: [],
    regimens: [{ from: 0, to: ANY, drug: "معجون أسنان للحساسية (نترات البوتاسيوم) مثل Sensodyne", dosage: "تفريش مرتين يوميًا بفرشاة ناعمة، يُدلَّك على المنطقة الحساسة دون شطف كثير × 4 أسابيع" }],
  },
];

export const byId = (id: string): CatalogDrug | undefined => CATALOG.find((d) => d.id === id);

/** نظام الجرعة المناسب للعمر؛ العمر المجهول يُعامل كبالغ (assumed = true) */
export function regimenFor(d: CatalogDrug, age: number | undefined): { regimen?: Regimen; assumed: boolean } {
  const assumed = age === undefined;
  const a = age ?? 30;
  return { regimen: d.regimens.find((r) => a >= r.from && a < r.to), assumed };
}

/** عمر تقريبي من سنة الميلاد (بلا عمر ← undefined) */
export function ageFromBirthYear(birthYear: number | undefined, now = new Date()): number | undefined {
  if (!birthYear || birthYear < 1900) return undefined;
  const a = now.getFullYear() - birthYear;
  return a >= 0 && a < 120 ? a : undefined;
}

// ── وصفات جاهزة
/** بند في وصفة جاهزة: خيارات مرتبة؛ يُختار الأنسب لحالة المريض والبقية بدائل */
export type SetItem = { opts: string[]; /** يُحذف البند إن اختير أحد هذه الأدوية */ skipIfHas?: string[] };
export type RxSet = { id: string; title: string; items: SetItem[]; notes: string[] };

export const RX_SETS: RxSet[] = [
  {
    id: "ext_simple",
    title: "بعد قلع بسيط",
    items: [{ opts: ["ibuprofen", "paracetamol", "diclofenac"] }, { opts: ["chlorhexidine", "saltwater"] }],
    notes: [
      "اضغط على الشاش 30 دقيقة، ولا تمضمض ولا تمصّ مكان القلع أول 24 ساعة.",
      "طعام بارد أو لين، ولا تدخين ولا قشّة أول 3 أيام.",
      "راجعنا عند نزف مستمر أو ألم يزداد بعد اليوم الثالث.",
    ],
  },
  {
    id: "ext_surgical",
    title: "قلع جراحي / ضرس عقل",
    items: [
      { opts: ["amoxicillin", "clindamycin", "azithromycin"] },
      { opts: ["ibuprofen", "diclofenac", "paracetamol"] },
      { opts: ["paracetamol"] },
      { opts: ["chlorhexidine", "saltwater"] },
    ],
    notes: [
      "كمادات باردة على الخد أول 24 ساعة ثم دافئة، ونم والرأس مرتفع.",
      "طعام بارد أو لين، ولا تدخين ولا قشّة، ولا تمضمض أول 24 ساعة.",
      "التورّم يبلغ ذروته في اليوم الثاني أو الثالث؛ راجعنا عند حرارة أو صعوبة بلع أو فتح الفم.",
    ],
  },
  {
    id: "abscess",
    title: "خراج / التهاب حاد",
    items: [
      { opts: ["amoxicillin", "augmentin", "clindamycin", "azithromycin"] },
      { opts: ["metronidazole"], skipIfHas: ["clindamycin", "augmentin"] },
      { opts: ["ibuprofen", "diclofenac", "paracetamol"] },
    ],
    notes: [
      "المضاد مساعد فقط؛ العلاج الأساسي إزالة السبب (تصريف/قلع/علاج عصب).",
      "راجعنا خلال 48–72 ساعة، وفورًا عند حرارة أو تورّم يمتد للعنق أو صعوبة بلع أو فتح الفم.",
    ],
  },
  {
    id: "perio_acute",
    title: "التهاب لثة / حول التاج",
    items: [{ opts: ["chlorhexidine", "saltwater"] }, { opts: ["metronidazole", "clindamycin"] }, { opts: ["ibuprofen", "diclofenac", "paracetamol"] }],
    notes: ["المضاد الحيوي عند أعراض عامة (حرارة/تورّم) فقط؛ احذفه إن لم يلزم.", "تنظيف دقيق حول المنطقة بفرشاة ناعمة."],
  },
  {
    id: "pulpitis",
    title: "ألم لب / بعد علاج العصب",
    items: [{ opts: ["ibuprofen", "diclofenac", "paracetamol"] }, { opts: ["paracetamol"] }],
    notes: ["المسكّن لا يغني عن علاج السن، والمضاد الحيوي غير مستطب في التهاب اللب بلا خراج."],
  },
  {
    id: "aphthous",
    title: "قرح فموية",
    items: [{ opts: ["triamcinolone", "benzydamine", "saltwater"] }, { opts: ["benzydamine", "chlorhexidine", "saltwater"] }],
    notes: ["تجنّب الأطعمة الحارّة والحامضة والخشنة. راجعنا إن استمرت القرحة أكثر من أسبوعين."],
  },
  {
    id: "candida",
    title: "فطار فموي",
    items: [{ opts: ["nystatin", "fluconazole"] }],
    notes: ["انزع الجهاز المتحرك ليلًا وانقعه بمطهّر مناسب، ونظّف الفرشاة."],
  },
  { id: "herpes", title: "هربس شفوي", items: [{ opts: ["aciclovir"] }], notes: ["لا تلمس الإصابة ثم عينيك، وتجنّب تقبيل الآخرين حتى تلتئم."] },
  { id: "sensitivity", title: "حساسية الأسنان", items: [{ opts: ["desens"] }], notes: ["قلّل المشروبات الباردة والحامضة، وفرشاة ناعمة بحركة لطيفة."] },
];
