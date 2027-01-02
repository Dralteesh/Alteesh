import { fmtDateFull, fmtTime } from "@/lib/common/dates";

/**
 * قوالب رسائل واتساب للمرضى (منطق نقي). الصيغة:
 *  - {الاسم} {التاريخ} {الوقت} {الإجراء} {المبلغ} {العيادة}: متغيّرات تُستبدل.
 *  - [ نص {المتغيّر} ]: مقطع اختياري، يُحذف كله إن كان أحد متغيّراته فارغًا (مثل اسم العيادة غير المعبّأ).
 * النصوص الافتراضية مطابقة حرفيًا لما كان مكتوبًا في الكود، فلا يتغيّر شيء حتى يعدّل المستخدم قالبًا.
 */
export type WaTemplateId = "reminder" | "confirm" | "balance" | "recall" | "installment" | "slot" | "waitlist" | "orthoElastics" | "orthoRetainer";

export const WA_VARS = ["الاسم", "التاريخ", "الوقت", "الإجراء", "المبلغ", "العيادة", "المطاط"] as const;
export type WaVarName = (typeof WA_VARS)[number];

export type WaTemplateDef = { label: string; hint: string; vars: WaVarName[]; text: string };

export const WA_TEMPLATES: Record<WaTemplateId, WaTemplateDef> = {
  reminder: {
    label: "تذكير بموعد",
    hint: "من تبويب اليوم ومتابعات المرضى",
    vars: ["الاسم", "التاريخ", "الوقت", "الإجراء", "العيادة"],
    text: "السلام عليكم {الاسم}، تذكير بموعدك في العيادة {التاريخ} الساعة {الوقت} ({الإجراء}). نرجو التأكيد. شكرًا[ — {العيادة}].",
  },
  confirm: {
    label: "تأكيد حضور",
    hint: "من شاشة اليوم في العيادة",
    vars: ["الاسم", "التاريخ", "الوقت", "العيادة"],
    text: "السلام عليكم {الاسم}، نذكّرك بموعدك[ في {العيادة}] {التاريخ} الساعة {الوقت}. نرجو تأكيد حضورك بالرد على هذه الرسالة.",
  },
  slot: {
    label: "عرض موعد شاغر",
    hint: "لمن في «يحتاجون موعدًا» عند توفّر موعد",
    vars: ["الاسم", "التاريخ", "الوقت", "العيادة"],
    text: "السلام عليكم {الاسم}، توفّر موعد[ في {العيادة}] {التاريخ} الساعة {الوقت}. هل يناسبك؟ نرجو الرد بالتأكيد ليُحجز لك.",
  },
  waitlist: {
    label: "وعد بموعد أبكر",
    hint: "إخبار المريض أننا سنتواصل عند توفّر موعد",
    vars: ["الاسم", "العيادة"],
    text: "السلام عليكم {الاسم}، عند توفّر موعد أبكر[ في {العيادة}] سنتواصل معك إن شاء الله.",
  },
  balance: {
    label: "تذكير بالمتبقي",
    hint: "رصيد المريض غير المسدَّد",
    vars: ["الاسم", "المبلغ", "العيادة"],
    text: "السلام عليكم {الاسم}، المتبقي لك من حساب العلاج {المبلغ}[ لدى {العيادة}]. شكرًا لك.",
  },
  installment: {
    label: "قسط مستحق",
    hint: "من شاشة الأقساط",
    vars: ["الاسم", "المبلغ", "العيادة"],
    text: "السلام عليكم {الاسم}، تذكير بقسط مستحق بقيمة {المبلغ}[ لدى {العيادة}]. شكرًا لك.",
  },
  orthoElastics: {
    label: "تذكير مطاطات التقويم",
    hint: "من قسم «تقويم» في ملف المريض",
    vars: ["الاسم", "المطاط", "العيادة"],
    text: "السلام عليكم {الاسم}، تذكير بمطاطات التقويم[ ({المطاط})]: ارتدِها طوال اليوم كما أوصاك الطبيب، وبدّلها بأخرى جديدة يوميًا. إن نفدت عندك أو انقطع منها شيء فمرّ علينا لنعطيك غيرها[ — {العيادة}].",
  },
  orthoRetainer: {
    label: "تذكير المحافظ بعد التقويم",
    hint: "من قسم «تقويم» في ملف المريض",
    vars: ["الاسم", "العيادة"],
    text: "السلام عليكم {الاسم}، تذكير بارتداء المحافظ (الريتينر) بالمدة التي أوصاك بها الطبيب، لأن الأسنان تميل للرجوع إن تركتها. انزعها عند الأكل والتفريش واحفظها في علبتها بعيدًا عن الحرارة. إن ضاعت أو انكسرت فتواصل معنا فورًا[ — {العيادة}].",
  },
  recall: {
    label: "استدعاء فحص دوري",
    hint: "من متابعات المرضى",
    vars: ["الاسم", "العيادة"],
    text: "السلام عليكم {الاسم}، نطمئن عليك ونذكّرك أن موعد فحصك الدوري قد حان. يسعدنا ترتيب موعد يناسبك. شكرًا[ — {العيادة}].",
  },
};

export const WA_TEMPLATE_IDS = Object.keys(WA_TEMPLATES) as WaTemplateId[];
export const WA_MAX_LEN = 1000;

/** قيم المتغيّرات الخام (التاريخ ISO والوقت HH:mm يُنسَّقان هنا) */
export type WaVars = { name?: string; date?: string; time?: string; procedure?: string; amount?: string; clinic?: string; elastics?: string };

export function waVarValues(v: WaVars): Record<WaVarName, string> {
  return {
    الاسم: v.name ?? "",
    التاريخ: v.date ? fmtDateFull(v.date) : "",
    الوقت: v.time ? fmtTime(v.time) : "",
    الإجراء: v.procedure ?? "",
    المبلغ: v.amount ?? "",
    العيادة: v.clinic ?? "",
    المطاط: v.elastics ?? "",
  };
}

/** يملأ قالبًا: المقاطع الاختيارية ثم المتغيّرات. متغيّر مجهول يبقى كما كُتب ليظهر الخطأ في المعاينة */
export function fillTemplate(tpl: string, values: Partial<Record<string, string>>): string {
  const valueOf = (name: string) => values[name] ?? undefined;
  const withOptional = tpl.replace(/\[([^\[\]]*)\]/g, (_m, inner: string) => {
    const names = [...inner.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
    return names.some((n) => !valueOf(n)) ? "" : inner;
  });
  return withOptional.replace(/\{([^{}]+)\}/g, (m, n: string) => (n in values ? (values[n] ?? "") : m));
}

/** القالب الفعلي: تعديل المستخدم إن وُجد وغير فارغ، وإلا الافتراضي */
export function templateText(id: WaTemplateId, overrides?: Partial<Record<string, string>>): string {
  const o = overrides?.[id];
  return typeof o === "string" && o.trim() ? o.slice(0, WA_MAX_LEN) : WA_TEMPLATES[id].text;
}

export function renderWa(id: WaTemplateId, overrides: Partial<Record<string, string>> | undefined, vars: WaVars): string {
  return fillTemplate(templateText(id, overrides), waVarValues(vars));
}

/** متغيّرات في النص ليست من المتغيّرات المعروفة (غالبًا خطأ إملائي) */
export function unknownVars(tpl: string): string[] {
  const known = new Set<string>(WA_VARS);
  return [...new Set([...tpl.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]).filter((n) => !known.has(n)))];
}

/** أمثلة للمعاينة في شاشة التعديل */
export const WA_SAMPLE: WaVars = { name: "أحمد", date: "2026-12-14", time: "10:30", procedure: "حشوة", amount: "150,000 ل.س", clinic: "عيادة النور", elastics: "3/16 مثلث" };
