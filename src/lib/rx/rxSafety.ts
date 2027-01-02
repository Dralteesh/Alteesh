/**
 * فحص تداخلات الأدوية وعرض بدائل، وبناء الوصفات الجاهزة حسب عمر المريض وحالته (دوال نقية).
 * لا تمنع شيئًا ولا تحفظ شيئًا: تُرجع تحذيرات وخيارات والطبيب يقرر ويعدّل كل سطر.
 * مصدر الحالة: التنبيهات المصنّفة + النص الحر في «التنبيهات الطبية» (أدوية المريض تُكتب هناك).
 */
import type { AlertFlag, Patient, PrescriptionLine } from "@/types";
import { norm, patientFlags } from "../patients/alerts";
import { appendNotes } from "../treatment/templates";
import { CATALOG, RX_SETS, ageFromBirthYear, byId, regimenFor, type CatalogDrug, type RxSet } from "./rxCatalog";

export type Sev = "avoid" | "caution" | "info";
export type RxIssue = { sev: Sev; text: string };

export type MedTag =
  | "warfarin" | "noac" | "antiplatelet" | "aceArb" | "diuretic" | "lithium" | "mtx"
  | "sulfonylurea" | "steroid" | "liver" | "theophylline" | "digoxin" | "colitis";

/** تُكتب بصيغة norm: بلا همزات ولا تاء مربوطة */
const MED_PATTERNS: Record<MedTag, RegExp> = {
  warfarin: /وارفارين|وارفرين|warfarin|coumadin|كومادين/,
  noac: /ريفاروكسابان|زارلتو|ابيكسابان|اليكويس|دابيغاتران|دابيجاتران|برادكسا|xarelto|eliquis|apixaban|dabigatran|rivaroxaban|pradaxa/,
  antiplatelet: /اسبرين|aspirin|كلوبيدوجريل|كلوبيدوغريل|بلافيكس|plavix|clopidogrel|تيكاجريلور|ticagrelor|brilinta/,
  aceArb: /كابتوبريل|انالابريل|راميبريل|ليزينوبريل|لوسارتان|فالسارتان|كانديسارتان|ايربيسارتان|captopril|enalapril|ramipril|lisinopril|losartan|valsartan|candesartan|irbesartan|ace inhibitor|sartan/,
  diuretic: /فوروسيميد|لازيكس|هيدروكلوروثيازيد|سبيرونولاكتون|furosemide|lasix|hydrochlorothiazide|spironolactone|مدر للبول|مدرات/,
  lithium: /ليثيوم|lithium/,
  mtx: /ميثوتريكسات|methotrexate|\bmtx\b/,
  sulfonylurea: /جليبنكلاميد|جليميبريد|جليكلازيد|دايابيتا|اماريل|diamicron|glibenclamide|glimepiride|gliclazide|amaryl/,
  steroid: /بريدنيزولون|بريدنيزون|كورتيزون|بريدنيزلون|prednisolone|prednisone|cortisone|dexamethasone|ديكساميثازون/,
  liver: /كبد|تشمع|cirrho|hepat|liver/,
  theophylline: /ثيوفيلين|theophylline/,
  digoxin: /ديجوكسين|ديغوكسين|digoxin/,
  colitis: /قولون تقرحي|كرون|التهاب قولون|colitis|crohn/,
};

export function detectMeds(text?: string): Set<MedTag> {
  const out = new Set<MedTag>();
  if (!text?.trim()) return out;
  const t = norm(text);
  for (const k of Object.keys(MED_PATTERNS) as MedTag[]) if (MED_PATTERNS[k].test(t)) out.add(k);
  return out;
}

export type Ctx = {
  /** عمر تقريبي؛ undefined = غير مسجّل (يُعامل كبالغ) */
  age?: number;
  flags: Set<AlertFlag>;
  meds: Set<MedTag>;
  /** معرّفات الأدوية الأخرى في الوصفة نفسها */
  others: string[];
};

export function patientCtx(p: Pick<Patient, "alertFlags" | "medicalAlerts" | "birthYear">, others: string[] = [], now = new Date()): Ctx {
  return { age: ageFromBirthYear(p.birthYear, now), flags: new Set(patientFlags(p)), meds: detectMeds(p.medicalAlerts), others };
}

/** اسم دواء مكتوب (من الكتالوج أو يدويًا) ← معرّف الكتالوج. الأوغمنتين قبل الأموكسيسيلين لتداخل الاسمين */
export function identify(drugName: string): CatalogDrug | undefined {
  const n = norm(drugName);
  if (!n.trim()) return undefined;
  // أسماء الأوغمنتين تحوي «أموكسيسيلين» فتُفحص أولًا
  const aug = byId("augmentin");
  if (aug?.match.test(n)) return aug;
  return CATALOG.find((d) => d.match.test(n));
}

const A = (text: string): RxIssue => ({ sev: "avoid", text });
const C = (text: string): RxIssue => ({ sev: "caution", text });
const I = (text: string): RxIssue => ({ sev: "info", text });

/** تحذيرات دواء من الكتالوج لسياق مريض معيّن (العمر + الأمراض + أدويته + بقية الوصفة) */
export function checkDrug(d: CatalogDrug, ctx: Ctx): RxIssue[] {
  const out: RxIssue[] = [];
  const f = ctx.flags;
  const m = ctx.meds;
  const age = ctx.age;
  const has = (...ids: string[]) => ids.some((i) => ctx.others.includes(i));

  if (!regimenFor(d, age).regimen) out.push(A(d.noRegimen || "لا نظام جرعة لهذا العمر."));

  const anticoag = f.has("anticoagulant") || m.has("warfarin") || m.has("noac") || m.has("antiplatelet");
  // مميّع غير محدد النوع أو وارفارين: خطر ارتفاع INR
  const warfarinLike = m.has("warfarin") || (f.has("anticoagulant") && !m.has("noac") && !m.has("antiplatelet"));
  const elderly = age !== undefined && age >= 65;

  switch (d.cls) {
    case "nsaid": {
      if (f.has("nsaid_allergy")) out.push(A("حساسية مضادات الالتهاب/الأسبرين."));
      if (anticoag) out.push(A("مع المميّع أو مضاد الصفيحات يرتفع خطر النزف، والأنسب باراسيتامول."));
      if (f.has("bleeding")) out.push(A("اضطراب نزف: تجنّب مضادات الالتهاب."));
      if (f.has("kidney")) out.push(A("مرض كلوي: قد تُضعف الكلية، والأنسب باراسيتامول."));
      if (f.has("pregnant")) out.push(A("حمل/إرضاع: تجنّب مضادات الالتهاب غير الستيرويدية، والأنسب باراسيتامول."));
      if (m.has("lithium")) out.push(A("يرفع مستوى الليثيوم في الدم."));
      if (m.has("mtx")) out.push(A("يرفع سمّية الميثوتريكسات."));
      if (m.has("aceArb") && m.has("diuretic")) out.push(A("مع مثبّط ACE/ARB ومدرّ معًا: خطر فشل كلوي حاد."));
      else if (m.has("aceArb") || m.has("diuretic")) out.push(C("يضعف مفعول دواء الضغط ويُجهد الكلية."));
      if (f.has("heart")) out.push(C("مرض قلب: تجنّبه في قصور القلب أو بعد احتشاء حديث، وإلا أقصر مدة."));
      if (f.has("hypertension") && !m.has("aceArb") && !m.has("diuretic")) out.push(C("ضغط: قد يرفع الضغط، أقصر مدة ممكنة."));
      if (f.has("asthma")) out.push(C("ربو: قد يحرّض نوبة عند من يتحسس منه."));
      if (m.has("steroid")) out.push(C("مع الكورتيزون الفموي يزداد خطر نزف المعدة."));
      if (m.has("liver")) out.push(C("مرض كبدي: حذر، وأقصر مدة."));
      if (elderly) out.push(C("مسنّ: خطر المعدة والكلية أعلى، أقصر مدة وأدنى جرعة."));
      if (has("ibuprofen", "diclofenac")) out.push(C("يوجد مضاد التهاب آخر في الوصفة، لا تجمع اثنين."));
      break;
    }
    case "paracetamol": {
      if (m.has("liver") || f.has("infectious")) out.push(C("مرض/التهاب كبد: لا تتجاوز 2 غ/يوم."));
      if (warfarinLike) out.push(I("مع الوارفارين: الاستعمال المنتظم بجرعات عالية قد يرفع INR، أقصر مدة."));
      if (elderly) out.push(I("مسنّ: الأقصى 3 غ/يوم عمليًا."));
      break;
    }
    case "penicillin": {
      if (f.has("penicillin_allergy")) out.push(A("حساسية بنسلين."));
      if (warfarinLike) out.push(C("قد يرفع INR قليلًا، راقبه."));
      if (m.has("mtx")) out.push(C("يرفع مستوى الميثوتريكسات."));
      if (f.has("kidney")) out.push(C("مرض كلوي: عدّل الجرعة حسب الوظيفة الكلوية."));
      if (d.id === "augmentin" && m.has("liver")) out.push(C("مرض كبدي: قد يسبب اصفرارًا كوليستاتيًا."));
      if (has("amoxicillin", "augmentin")) out.push(C("يوجد أموكسيسيلين/أوغمنتين آخر في الوصفة."));
      break;
    }
    case "lincosamide": {
      if (m.has("colitis")) out.push(C("التهاب قولون: خطر إسهال شديد."));
      if (m.has("liver")) out.push(C("مرض كبدي: عدّل الجرعة."));
      if (warfarinLike) out.push(I("قد يؤثر على INR، راقبه."));
      break;
    }
    case "macrolide": {
      if (warfarinLike) out.push(C("يرفع INR مع الوارفارين، راقبه أو اختر بديلًا."));
      if (m.has("digoxin")) out.push(C("يرفع مستوى الديجوكسين."));
      if (m.has("theophylline")) out.push(C("يرفع مستوى الثيوفيلين."));
      if (f.has("heart")) out.push(C("مرض قلب: قد يطيل QT ويسبب اضطراب نظم."));
      if (m.has("liver")) out.push(C("مرض كبدي: حذر."));
      break;
    }
    case "nitroimidazole": {
      if (warfarinLike) out.push(A("يرفع INR بشدة مع الوارفارين وخطر نزف."));
      if (m.has("lithium")) out.push(C("قد يرفع مستوى الليثيوم."));
      if (m.has("liver")) out.push(C("مرض كبدي: خفّض الجرعة."));
      if (f.has("pregnant")) out.push(C("حمل: يُتجنّب في الثلث الأول إن أمكن."));
      break;
    }
    case "azole": {
      if (warfarinLike) out.push(A("يرفع INR بشدة مع الوارفارين وخطر نزف."));
      if (m.has("noac")) out.push(C("يرفع مستوى مضادات التخثر الفموية الجديدة."));
      if (f.has("pregnant")) out.push(A("حمل: يُتجنّب الفلوكونازول."));
      if (m.has("sulfonylurea")) out.push(C("مع أدوية السكري الفموية: خطر هبوط السكر."));
      if (f.has("heart")) out.push(C("مرض قلب: قد يطيل QT."));
      if (f.has("kidney")) out.push(C("مرض كلوي: عدّل الجرعة."));
      if (m.has("liver")) out.push(C("مرض كبدي: حذر."));
      break;
    }
    case "antiseptic": {
      if (d.id === "benzydamine") {
        if (f.has("asthma") || f.has("nsaid_allergy")) out.push(C("قد يسبب تشنجًا قصبيًا لدى المتحسسين من الأسبرين أو مرضى الربو."));
        if (f.has("pregnant")) out.push(C("حمل/إرضاع: تحقّق قبل الوصف."));
      }
      break;
    }
    case "steroid":
    case "antifungal":
    case "antiviral":
    case "rinse":
    case "desens":
      break;
  }
  if (elderly && out.length === 0 && d.cls !== "rinse") out.push(I("مسنّ: ابدأ بأدنى جرعة وراجع وظيفة الكلية."));
  return out;
}

const score = (issues: RxIssue[]) => issues.reduce((s, i) => s + (i.sev === "avoid" ? 100 : i.sev === "caution" ? 1 : 0), 0);
export const hasAvoid = (issues: RxIssue[]) => issues.some((i) => i.sev === "avoid");

export type LineChoice = { id: string; label: string; drug: string; dosage: string; note?: string; instruction?: string; issues: RxIssue[] };

/** سطر الوصفة لدواء من الكتالوج حسب العمر، أو undefined إن لم يوجد نظام */
export function lineFor(d: CatalogDrug, ctx: Ctx): LineChoice | undefined {
  const r = regimenFor(d, ctx.age).regimen;
  if (!r) return undefined;
  return { id: d.id, label: d.label, drug: r.drug, dosage: r.dosage, note: r.note, instruction: d.instruction, issues: checkDrug(d, ctx) };
}

/** بدائل دواء لهذا المريض: الأنسب أولًا، وبلا ما يستحق التجنّب أو لا جرعة له لعمره */
export function alternativesFor(d: CatalogDrug, ctx: Ctx): LineChoice[] {
  return d.alts
    .map((id) => byId(id))
    .filter((x): x is CatalogDrug => !!x)
    .map((x) => lineFor(x, { ...ctx, others: ctx.others.filter((o) => o !== d.id) }))
    .filter((x): x is LineChoice => !!x && !hasAvoid(x.issues))
    .sort((a, b) => score(a.issues) - score(b.issues));
}

export type LineReview = { index: number; drugName: string; id: string; label: string; issues: RxIssue[]; alternatives: LineChoice[] };

/** مراجعة أسطر الوصفة: كل دواء معروف فيه تحذير يظهر مع بدائله؛ المجهول يمرّ بلا فحص هنا */
export function reviewLines(lines: PrescriptionLine[], p: Pick<Patient, "alertFlags" | "medicalAlerts" | "birthYear">, now = new Date()): LineReview[] {
  const ids = lines.map((l) => identify(l.drug)?.id);
  const out: LineReview[] = [];
  lines.forEach((l, index) => {
    const d = ids[index] ? byId(ids[index]!) : undefined;
    if (!d) return;
    const others = ids.filter((_, k) => k !== index).filter((x): x is string => !!x);
    const ctx = patientCtx(p, others, now);
    const issues = checkDrug(d, ctx);
    if (!issues.some((i) => i.sev !== "info")) return;
    out.push({ index, drugName: l.drug, id: d.id, label: d.label, issues, alternatives: alternativesFor(d, ctx) });
  });
  return out;
}

export type SetResult = {
  lines: PrescriptionLine[];
  notes: string;
  picks: { id: string; label: string; issues: RxIssue[]; alternatives: LineChoice[] }[];
  /** رسائل للطبيب: ما استُبدل أو حُذف ولماذا */
  messages: string[];
};

/** يبني وصفة جاهزة: لكل بند يختار أنسب دواء لعمر المريض وحالته (الترتيب يكسر التعادل) ويبقي الباقي بدائل */
export function buildSet(set: RxSet, p: Pick<Patient, "alertFlags" | "medicalAlerts" | "birthYear">, now = new Date()): SetResult {
  const base = patientCtx(p, [], now);
  const chosen: string[] = [];
  const lines: PrescriptionLine[] = [];
  const picks: SetResult["picks"] = [];
  const messages: string[] = [];
  let notes = "";

  for (const item of set.items) {
    if (item.skipIfHas?.some((x) => chosen.includes(x))) continue;
    const ctx: Ctx = { ...base, others: [...chosen] };
    const cands = item.opts
      .map((id, order) => ({ d: byId(id), order }))
      .filter((x): x is { d: CatalogDrug; order: number } => !!x.d && !chosen.includes(x.d.id))
      .map((x) => ({ ...x, line: lineFor(x.d, ctx) }))
      .filter((x): x is { d: CatalogDrug; order: number; line: LineChoice } => !!x.line);
    if (!cands.length) {
      if (!item.opts.every((o) => chosen.includes(o))) messages.push(`لا خيار مناسب لعمر المريض في بند: ${byId(item.opts[0])?.label ?? item.opts[0]}.`);
      continue;
    }
    cands.sort((a, b) => score(a.line.issues) - score(b.line.issues) || a.order - b.order);
    const best = cands[0];
    if (best.order > 0) messages.push(`استُبدل «${byId(item.opts[0])?.label}» بـ«${best.d.label}» لملاءمته لعمر المريض/حالته.`);
    if (hasAvoid(best.line.issues)) messages.push(`كل خيارات «${byId(item.opts[0])?.label}» فيها تحذير لهذا المريض، راجع التفاصيل.`);
    chosen.push(best.d.id);
    lines.push({ drug: best.line.drug, dosage: best.line.note ? `${best.line.dosage} (${best.line.note})` : best.line.dosage });
    if (best.line.instruction) notes = appendNotes(notes, best.line.instruction);
    picks.push({
      id: best.d.id,
      label: best.d.label,
      issues: best.line.issues,
      alternatives: cands.slice(1).filter((c) => !hasAvoid(c.line.issues)).map((c) => c.line),
    });
  }
  for (const n of set.notes) notes = appendNotes(notes, n);
  return { lines, notes, picks, messages };
}

export const setById = (id: string): RxSet | undefined => RX_SETS.find((s) => s.id === id);
