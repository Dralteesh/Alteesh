/**
 * دفعة implant2 (البند 8): ج3 موافقة الجراحة بتوقيع الإصبع • ج4 تعليمات ما بعد الجراحة •
 * ج5 ربط الزرعة بطلب المخبر وتنبيه التأخر • ج6 متابعة سنوية. دوال نقية بلا React ولا مخازن.
 * شكل البيانات: إضافة اختيارية واحدة `LabOrder.forImplant`؛ الباقي يُحسب أو يُخزَّن بالأنواع الموجودة (ConsentRecord وFollowUpRule).
 */
import { addDays } from "@/lib/common/dates";
import { CONSENT_TEMPLATES, fillConsent, type ConsentTemplate } from "@/lib/treatment/consents";
import { implantStageOf } from "@/lib/dental/implantRecord";
import { needsFittingBooking, overdueLabOrders } from "@/lib/patients/patientType";
import { IMPLANT_YEARLY, lastMatching } from "@/lib/patients/periodic";
import type { Appointment, ClinicSession, FollowUpRule, Patient } from "@/types";
import type { ConsentRecord, LabOrder } from "@/types/extras";

const diffDays = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);

// ───────────────────────────── ج3: موافقة الجراحة

export const IMPLANT_CONSENT_ID = "implant";

export type ImplantConsentState = {
  state: "none" | "pending" | "signed";
  record?: ConsentRecord;
  /** وُقّعت بعد تاريخ الجراحة (تنبيه) */
  afterSurgery: boolean;
};

/** حالة موافقة الزرع للمريض: الموقَّعة الأحدث، وإلا غير الموقَّعة الأحدث، وإلا لا شيء */
export function implantConsentState(consents: ConsentRecord[], patientId: string, surgeryDate?: string): ImplantConsentState {
  const mine = consents.filter((c) => c.patientId === patientId && c.templateId === IMPLANT_CONSENT_ID).sort((a, b) => b.createdAt - a.createdAt);
  const signed = mine.find((c) => c.signed);
  if (signed) return { state: "signed", record: signed, afterSurgery: !!surgeryDate && signed.date > surgeryDate };
  if (mine[0]) return { state: "pending", record: mine[0], afterSurgery: false };
  return { state: "none", afterSurgery: false };
}

/** مسودة موافقة الزرع مملوءة باسم المريض والعيادة والطبيب (undefined إن غاب القالب) */
export function implantConsentDraft(patient: Patient, ctx: { clinic: string; doctor: string }): { templateId: string; title: string; body: string } | undefined {
  const t: ConsentTemplate | undefined = CONSENT_TEMPLATES.find((x) => x.id === IMPLANT_CONSENT_ID);
  if (!t) return undefined;
  return { templateId: t.id, title: t.title, body: fillConsent(t, patient, ctx) };
}

// ───────────────────────────── ج4: تعليمات ما بعد الجراحة

/** تظهر لافتة التذكير في اليوم نفسه وحتى يومين بعد الجراحة */
export const AFTERCARE_WINDOW_DAYS = 2;

/** عدد الأيام منذ الجراحة إن كنا داخل نافذة التذكير (0 = اليوم)، وإلا undefined */
export function aftercareDays(surgeryDate: string | undefined, today: string): number | undefined {
  if (!surgeryDate) return undefined;
  const d = diffDays(today, surgeryDate);
  return d >= 0 && d <= AFTERCARE_WINDOW_DAYS ? d : undefined;
}

/**
 * تعليمات عامة بلا أي جرعة دوائية: الدواء «كما وصفه الطبيب». يراجع الطبيب النص ويعدّله في واتساب قبل الإرسال.
 */
export const IMPLANT_AFTERCARE: string[] = [
  "اعضّ على الشاش نحو نصف ساعة؛ وإن بقي نزف خفيف بدّل الشاش واضغط عليه من جديد.",
  "في أول 24 ساعة ضع كمادة باردة على الخد من الخارج (15–20 دقيقة ثم استراحة) لتقليل التورم.",
  "في اليوم الأول: لا تتمضمض بقوة ولا تبصق ولا تستعمل القشّة ولا تلمس مكان الجراحة بلسانك أو أصابعك.",
  "تناول طعامًا لينًا باردًا أو فاترًا، وتجنّب المضغ على جهة الزرعة.",
  "امتنع عن التدخين فهو يهدد نجاح الزرعة، وتجنّب المجهود الشديد يومين.",
  "الأدوية: تناول المضاد الحيوي والمسكّن الموصوفين لك بالمواعيد والجرعات المكتوبة في الوصفة، وأكمل مدة المضاد الحيوي حتى لو زال الألم. لا تغيّر الجرعة دون استشارتنا.",
  "من اليوم التالي نظّف أسنانك بفرشاة ناعمة بعيدًا عن مكان الجراحة، واستعمل غسول الفم إن وُصف لك.",
  "تواصل معنا فورًا عند: نزف لا يتوقف، تورم يزداد بعد اليوم الثالث، حرارة، ألم شديد لا يزول بالمسكّن، أو صديد/طعم كريه.",
];

/** نص واتساب جاهز لتعليمات ما بعد الجراحة */
export function implantAftercareText(i: { name: string; clinic?: string; doctor?: string }): string {
  const sign = [i.doctor ? `د. ${i.doctor.replace(/^د\.?\s*/, "")}` : "", i.clinic ?? ""].filter(Boolean).join(" — ");
  const lines = IMPLANT_AFTERCARE.map((l, n) => `${n + 1}. ${l}`);
  return [`السلام عليكم ${i.name}، تعليمات ما بعد زراعة السن:`, ...lines, "سلامتك، ونحن بخدمتك.", ...(sign ? [sign] : [])].join("\n");
}

// ───────────────────────────── ج5: ربط الزرعة بطلب المخبر

export type ImplantPiece = "abutment" | "crown" | "other";

export const PIECE_LABEL: Record<ImplantPiece, string> = { abutment: "دعامة", crown: "تاج", other: "قطعة" };

/** نوع القطعة من نص العمل المطلوب */
export function pieceOf(o: Pick<LabOrder, "work">): ImplantPiece {
  if (/دعامة|abutment/i.test(o.work)) return "abutment";
  if (/تاج|تلبيسة|crown|جسر|bridge/i.test(o.work)) return "crown";
  return "other";
}

/** طلب مخبر خاص بالزرع: معلَّم صراحةً (forImplant) أو يذكر الدعامة/الزرع في اسم العمل */
export function isImplantLab(o: LabOrder): boolean {
  return o.forImplant === true || /دعامة|abutment|زرع|زرعة|implant|غرسة/i.test(o.work);
}

/** مرحلة الزرع التي تُحجز عند وصول القطعة */
export function bookStageFor(piece: ImplantPiece): string {
  return piece === "crown" ? "تركيب تاج" : "تركيب دعامة";
}

export type ImplantLab = { order: LabOrder; piece: ImplantPiece; /** أيام التأخر عن موعد التسليم (0 = غير متأخر) */ daysLate: number; /** وصلت القطعة ولا موعد تركيب محجوز */ needsBooking: boolean };

/** طلبات المخبر المفتوحة (غير المركّبة) لزرع المريض، الأقدم تسليمًا أولًا */
export function implantLabs(orders: LabOrder[], appts: Appointment[], patientId: string, today: string): ImplantLab[] {
  const mine = orders.filter((o) => o.patientId === patientId && o.status !== "fitted" && isImplantLab(o));
  const late = new Map(overdueLabOrders(mine, patientId, today).map((a) => [a.order.id, a.daysLate]));
  return mine
    .map((order) => ({ order, piece: pieceOf(order), daysLate: late.get(order.id) ?? 0, needsBooking: needsFittingBooking(order, appts, today) }))
    .sort((a, b) => (a.order.dueOn ?? "9999").localeCompare(b.order.dueOn ?? "9999"));
}

/** القطع المتأخرة فقط (للتنبيه في القسم وملخصه) */
export const lateImplantLabs = (labs: ImplantLab[]): ImplantLab[] => labs.filter((l) => l.daysLate > 0);

// ───────────────────────────── ج6: المتابعة السنوية

export const YEARLY_LABEL = IMPLANT_YEARLY.label;

/** قاعدة المتابعة السنوية إن وُجدت عند المريض (بالاسم) */
export function yearlyRuleOf(patient: Patient): FollowUpRule | undefined {
  return (patient.followUps ?? []).find((r) => r.label === YEARLY_LABEL);
}

/** نقطة بداية العدّ: آخر زيارة زرع حتى اليوم (موعد منجز أو جلسة)، وإلا تاريخ الجراحة، وإلا اليوم */
export function yearlyAnchor(i: { appts: Appointment[]; sessions: ClinicSession[]; patientId: string; today: string; surgeryDate?: string }): string {
  const dates: string[] = [];
  for (const a of i.appts) if (a.patientId === i.patientId && (a.status === "done" || a.status === "arrived") && a.date <= i.today && implantStageOf(a)) dates.push(a.date);
  for (const s of i.sessions) if (s.patientId === i.patientId && s.date <= i.today && /زرع|implant/i.test(s.procedure)) dates.push(s.date);
  dates.sort();
  return dates[dates.length - 1] ?? i.surgeryDate ?? i.today;
}

export function newYearlyRule(id: string, anchor: string): FollowUpRule {
  return { id, label: IMPLANT_YEARLY.label, everyDays: IMPLANT_YEARLY.everyDays, matchSource: IMPLANT_YEARLY.matchSource, anchor, active: true };
}

/** موعد المتابعة السنوية القادمة وما تبقى (سالب = متأخر) */
export function yearlyDue(rule: FollowUpRule, i: { appts: Appointment[]; sessions: ClinicSession[]; patientId: string; today: string }): { last: string; due: string; daysLeft: number } {
  const last = lastMatching(rule, i.patientId, i.sessions, i.appts, i.today);
  const due = addDays(last, rule.everyDays);
  return { last, due, daysLeft: diffDays(due, i.today) };
}
