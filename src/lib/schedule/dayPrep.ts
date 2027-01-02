/**
 * «جهّز قبل الموعد» (اقتراحا أ6 وأ7): دوال نقية (بلا React ولا مخازن) تحسب لكل موعد:
 *  - أنواع الزيارة (تقويم، تيجان، زرع، أطفال، عصب) من اسم الإجراء وما كُتب في حقول الموعد وعمر المريض.
 *  - سطر استعداد واحد: العدّة، حال المخبر، حال الموافقة.
 *  - قائمة «ناقص قبل الموعد»: موافقة غير موقّعة، أشعة غير مرفقة، دفعة مستحقة، قطعة مخبر لم تصل.
 * لا تغيّر أي بيانات ولا تنشئ شيئًا؛ هي عرض فقط.
 */
import { CONSENT_TEMPLATES } from "@/lib/treatment/consents";
import { ALL_TYPE_KEYS, PATIENT_TYPES, procedureTypes, type PatientTypeKey } from "@/lib/patients/patientType";
import type { Appointment, InventoryItem, Patient, ProcedureDef, TreatmentPlan } from "@/types";
import type { ConsentRecord, LabOrder } from "@/types/extras";
import { labHasPiece } from "@/lib/treatment/labFlow";
import { coopLabel, isCoop } from "@/lib/dental/pedoCare";
import { labStateOfItem } from "@/lib/treatment/labLink";
import { supplySummary, visitSupplies } from "@/lib/treatment/supplies";
import { consentToAsk, visitPull } from "@/lib/visit/visitLink";

/** مواعيد مفتوحة فقط تُجهَّز لها الأشياء (المنتهي والملغى والغائب لا تحتاج) */
export const isOpenAppt = (a: Pick<Appointment, "status">) => a.status === "scheduled" || a.status === "arrived";

/** أنواع هذه الزيارة: من اسم الإجراء، وأي حقل نوع مملوء في الموعد، والأطفال بالعمر (أقل من 13) */
export function visitTypes(
  a: Pick<Appointment, "procedure" | "extra">,
  p: Pick<Patient, "birthYear"> | undefined,
  nowYear = new Date().getFullYear(),
): PatientTypeKey[] {
  const set = new Set<PatientTypeKey>(procedureTypes(a.procedure));
  for (const k of ALL_TYPE_KEYS) {
    const e = a.extra?.[k] as Record<string, unknown> | undefined;
    if (e && Object.values(e).some((v) => v !== undefined && v !== null && v !== "")) set.add(k);
  }
  if (p?.birthYear && nowYear - p.birthYear < 13) set.add("pedo");
  return ALL_TYPE_KEYS.filter((k) => set.has(k));
}

// ---------------------------------------------------------------- العدّة

function kitDetail(k: PatientTypeKey, a: Pick<Appointment, "extra">): string[] {
  const x = a.extra;
  const out: string[] = [];
  if (k === "ortho") {
    if (x?.ortho?.wire) out.push(`سلك ${x.ortho.wire}`);
    if (x?.ortho?.elastics) out.push(`مطاط ${x.ortho.elastics}`);
  } else if (k === "implant") {
    const s = [x?.implant?.system, x?.implant?.size].filter(Boolean).join(" ");
    if (s) out.push(s);
  } else if (k === "endo") {
    if (x?.endo?.canals) out.push(`قنوات ${x.endo.canals}`);
  }
  return out;
}

/** «عدّة التقويم (سلك 016)»: الاسم من النوع، والتفاصيل مما كتبه الطبيب في الموعد نفسه (لا شيء مخترَع) */
export function kitText(types: PatientTypeKey[], a: Pick<Appointment, "extra">): string | null {
  if (!types.length) return null;
  return types
    .slice(0, 2)
    .map((k) => {
      const d = kitDetail(k, a);
      return `عدّة ${PATIENT_TYPES[k].label}${d.length ? ` (${d.join("، ")})` : ""}`;
    })
    .join(" + ");
}

// ---------------------------------------------------------------- المخبر

export type LabState = { kind: "received" | "pending" | "late"; work: string; daysLate?: number };

const FITTING = /تركيب|تجربة|تسليم|fit/i;

/** هل الزيارة تركيب/تجربة (يُنتظر فيها وصول قطعة من المخبر)؟ */
export function isFittingVisit(a: Pick<Appointment, "procedure" | "extra">): boolean {
  return FITTING.test(`${a.procedure} ${a.extra?.crowns?.stage ?? ""} ${a.extra?.implant?.stage ?? ""}`);
}

const dayDiff = (a: string, b: string) => Math.round((new Date(a + "T00:00:00").getTime() - new Date(b + "T00:00:00").getTime()) / 86_400_000);

/** حال عمل المخبر المفتوح لهذا المريض (لتيجان/زرع أو إن رُبط الموعد بطلب مخبر)؛ null إن لا طلب مفتوح */
export function labState(types: PatientTypeKey[], a: Pick<Appointment, "patientId" | "extra">, labOrders: LabOrder[], today: string): LabState | null {
  const linked = a.extra?.crowns?.labOrderId;
  if (!linked && !types.includes("crowns") && !types.includes("implant")) return null;
  const open = labOrders.filter((o) => o.patientId === a.patientId && o.status !== "fitted");
  const pick = (linked ? open.find((o) => o.id === linked) : undefined) ?? open.find((o) => labHasPiece(o.status)) ?? [...open].sort((x, y) => (x.sentOn < y.sentOn ? 1 : -1))[0];
  if (!pick) return null;
  if (labHasPiece(pick.status)) return { kind: "received", work: pick.work };
  if (pick.dueOn && pick.dueOn < today) return { kind: "late", work: pick.work, daysLate: dayDiff(today, pick.dueOn) };
  return { kind: "pending", work: pick.work };
}

// ---------------------------------------------------------------- الموافقات

/** نموذج الموافقة المطلوب لكل نوع (التيجان والأطفال بلا نموذج خاص) */
const CONSENT_FOR: Record<PatientTypeKey, string | null> = { ortho: "ortho", implant: "implant", endo: "endo", crowns: null, pedo: null };
const EXTRACTION = /قلع|extract/i;

export function consentIdsNeeded(types: PatientTypeKey[], procedure: string): string[] {
  const ids = new Set<string>();
  for (const k of types) {
    const id = CONSENT_FOR[k];
    if (id) ids.add(id);
  }
  if (EXTRACTION.test(procedure)) ids.add("extraction");
  return [...ids];
}

const consentTitle = (id: string) => CONSENT_TEMPLATES.find((t) => t.id === id)?.title ?? "موافقة";

/** الموافقات المطلوبة وأيّها ناقص (غير موجودة أو غير موقّعة) */
export function consentState(types: PatientTypeKey[], procedure: string, patientId: string, consents: ConsentRecord[]): { needed: string[]; missing: { id: string; title: string }[] } {
  const needed = consentIdsNeeded(types, procedure);
  const mine = consents.filter((c) => c.patientId === patientId && c.signed);
  const missing = needed.filter((id) => !mine.some((c) => c.templateId === id)).map((id) => ({ id, title: consentTitle(id) }));
  return { needed, missing };
}

// ---------------------------------------------------------------- الأشعة

/** زيارات يلزمها وجود أشعة في ملف المريض: زرع، عصب، قلع/جراحة */
export function needsXray(types: PatientTypeKey[], procedure: string): boolean {
  return types.includes("implant") || types.includes("endo") || /قلع|جراح|extract|surg/i.test(procedure);
}

// ---------------------------------------------------------------- التجميع

export type PrepInput = {
  appt: Appointment;
  patient?: Pick<Patient, "birthYear">;
  labOrders: LabOrder[];
  consents: ConsentRecord[];
  /** للمريض صورة بنوع «أشعة» على هذا الجهاز */
  hasXray: boolean;
  /** صور المرضى مستعملة على هذا الجهاز أصلًا (صورها لا تُزامَن، فبلا ذلك لا نحكم بغياب الأشعة) */
  photosInUse: boolean;
  /** سجل الموافقات مستعمل في العيادة أصلًا (وإلا لا نزعج بـ«غير موقّعة» لعيادة لا تستعملها) */
  consentsInUse: boolean;
  /** رصيد المريض المستحق؛ undefined لمن لا يرى المال */
  balance?: number;
  today: string;
  nowYear?: number;
  /** د3: تعاون الطفل في آخر زيارة مسجّلة (1–4)، لسطر التهيئة قبل الموعد */
  coop?: number;
  /** ح1 (خطة الربط): الخطط وكتالوج الإجراءات يكمّلان السطر بروابط البنود (المخبر بالمعرّف، موافقة الكتالوج، بنود الزيارة) */
  plans?: TreatmentPlan[];
  procedures?: ProcedureDef[];
  /** مخزون العيادة لمن يملك صلاحيته فقط (لتنبيه نقص مواد الإجراء) */
  inventory?: InventoryItem[];
};

export type MissingKind = "consent" | "xray" | "balance" | "lab" | "stock";
export type Missing = { kind: MissingKind; label: string; detail?: string; amount?: number };

export type DayPrep = { types: PatientTypeKey[]; line: string | null; missing: Missing[] };

const EMPTY: DayPrep = { types: [], line: null, missing: [] };

/** كل ما يلزم لموعد واحد. الموعد غير المفتوح (منتهٍ/ملغى/غائب) يرجع بلا سطر ولا نواقص، لكن بنوعه */
export function dayPrep(i: PrepInput): DayPrep {
  const { appt: a } = i;
  const types = visitTypes(a, i.patient, i.nowYear);
  if (!isOpenAppt(a)) return { ...EMPTY, types };

  const lab = labState(types, a, i.labOrders, i.today);
  const cons = consentState(types, a.procedure, a.patientId, i.consents);

  const parts: string[] = [];
  const kit = kitText(types, a);
  if (kit) parts.push(kit);
  if (lab) parts.push(lab.kind === "received" ? "المخبر: وصل ✓" : lab.kind === "late" ? `المخبر: متأخر ${lab.daysLate} يوم` : "المخبر: لم يصل بعد");
  if (types.includes("pedo") && isCoop(i.coop)) parts.push(`تعاون الطفل آخر مرة: ${i.coop}/4 (${coopLabel(i.coop)})`);
  if (cons.needed.length && i.consentsInUse) parts.push(cons.missing.length ? "الموافقة: غير موقّعة" : "الموافقة: موقّعة ✓");

  const missing: Missing[] = [];
  if (i.consentsInUse && cons.missing.length) missing.push({ kind: "consent", label: "موافقة غير موقّعة", detail: cons.missing[0].title });
  if (i.photosInUse && !i.hasXray && needsXray(types, a.procedure)) missing.push({ kind: "xray", label: "أشعة غير مرفقة" });
  if (i.balance !== undefined && i.balance > 0) missing.push({ kind: "balance", label: "دفعة مستحقة", amount: i.balance });
  if (lab && lab.kind !== "received" && isFittingVisit(a)) missing.push({ kind: "lab", label: "قطعة مخبر لم تصل", detail: lab.work });

  // ح1: ما تضيفه روابط الخطة والكتالوج والمخزون (يُكمّل ما سبق ولا يكرّر نوعًا موجودًا)
  if (i.plans && i.procedures) linkStatus(i, i.plans, i.procedures, parts, missing);

  return { types, line: parts.length ? parts.join(" • ") : null, missing };
}

const hasKind = (m: Missing[], k: MissingKind) => m.some((x) => x.kind === k);

/**
 * ح1: سطر حالة الموعد من الروابط (دوال نقية):
 *  - «بنود اليوم»: بنود الخطة المفتوحة المربوطة بالموعد (أو المطابقة بالإجراء والسنّ).
 *  - المخبر: طلب مربوط ببند الزيارة بالمعرّف ← «المخبر (تاج): وصل ✓/عند المخبر/متأخر»؛ ولم يصل ← «قطعة مخبر لم تصل».
 *  - الموافقة: ما يطلبه كتالوج الإجراءات (د1) ولم يوقَّع، إن لم يُذكر نقص موافقة من قبل.
 *  - المواد: نقص مخزون لمواد الإجراء (د3) لمن يملك صلاحية المخزون.
 */
function linkStatus(i: PrepInput, plans: TreatmentPlan[], procedures: ProcedureDef[], parts: string[], missing: Missing[]): void {
  const a = i.appt;
  const pull = visitPull(a, plans);
  const open = pull.itemIds
    .map((id) => plans.flatMap((p) => p.items).find((x) => x.id === id))
    .filter((x): x is NonNullable<typeof x> => !!x && !x.done);
  if (open.length) parts.push(open.length === 1 ? `بند اليوم: ${open[0].procedure}` : `بنود اليوم: ${open.length}`);

  // الطلب المربوط ببند الزيارة بالمعرّف أدق من التقدير بنوع المريض، فيحلّ محلّ سطر «المخبر:» القديم
  const states = open.map((x) => ({ x, s: labStateOfItem(x.id, i.labOrders, i.today) })).filter((r) => !!r.s);
  if (states.length) {
    const pending = states.find((r) => r.s && !labHasPiece(r.s.status) && r.s.status !== "fitted");
    const first = pending ?? states[0];
    const s = first.s!;
    for (let n = parts.length - 1; n >= 0; n--) if (parts[n].startsWith("المخبر:")) parts.splice(n, 1);
    parts.push(pending ? `المخبر (${first.x.procedure}): ${s.late ? "متأخر" : s.label}` : `المخبر (${first.x.procedure}): ${s.label} ✓`);
    if (pending && !hasKind(missing, "lab")) missing.push({ kind: "lab", label: "قطعة مخبر لم تصل", detail: pending.x.procedure });
  }

  if (i.consentsInUse && !hasKind(missing, "consent")) {
    const ask = consentToAsk(a.procedure, a.patientId, i.consents, procedures);
    if (ask) {
      missing.push({ kind: "consent", label: "موافقة غير موقّعة", detail: ask.template.title });
      if (!parts.some((p) => p.startsWith("الموافقة:"))) parts.push("الموافقة: غير موقّعة");
    }
  }

  if (i.inventory) {
    const short = visitSupplies({ procedure: a.procedure, teethCount: a.teeth?.length, list: procedures, inventory: i.inventory }).filter((l) => l.short > 0);
    if (short.length) missing.push({ kind: "stock", label: "مواد ناقصة", detail: supplySummary(short) });
  }
}

/**
 * ح2: ما يُنبَّه إليه قبل «بدء الزيارة»: كل النواقص عدا الموافقة (لها سؤالها الخاص د2) وعدا الرصيد (معلومة لا نقص يمنع البدء).
 * لا يمنع البدء أبدًا؛ الطبيب يقرر.
 */
export const startGaps = (m: Missing[] | undefined): Missing[] => (m ?? []).filter((x) => x.kind !== "consent" && x.kind !== "balance");

/** نص تنبيه بدء الزيارة: «أشعة غير مرفقة، قطعة مخبر لم تصل (تاج)» */
export const gapsText = (m: Missing[]): string => m.map((x) => (x.detail ? `${x.label} (${x.detail})` : x.label)).join("، ");

/** «ناقص: موافقة، أشعة»: نص قصير للقوائم الضيقة (مثل تأكيد مواعيد الغد) */
export function missingShort(m: Missing[]): string {
  const short: Record<MissingKind, string> = { consent: "موافقة", xray: "أشعة", balance: "دفعة", lab: "قطعة المخبر", stock: "مواد" };
  return m.length ? `ناقص: ${m.map((x) => short[x.kind]).join("، ")}` : "";
}

/** أشعة كل مريض مرة واحدة (لا مرور على كل الصور لكل موعد) */
export function xrayPatientIds(photos: { patientId: string; kind: string }[]): Set<string> {
  const s = new Set<string>();
  for (const p of photos) if (p.kind === "xray") s.add(p.patientId);
  return s;
}
