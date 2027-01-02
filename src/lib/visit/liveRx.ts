/**
 * «الجلسة الجارية» — الدفعة 6: الوصفة داخل الورقة. دوال نقية بلا React ولا مخازن (قابلة للاختبار).
 * لا تعيد كتابة منطق الوصفات: الجرعات والتداخلات من `rxCatalog/rxSafety` عبر `RxAssist`، وهنا فقط:
 * اقتراح الوصفات الجاهزة حسب إجراء الموعد، وختم الوصفة بمعرّف الزيارة، ومسودة تبقى إن أُغلقت الورقة قبل الحفظ.
 */
import { RX_SETS } from "@/lib/rx/rxCatalog";
import type { RxSet } from "@/lib/rx/rxCatalog";
import { visitTypes } from "@/lib/patients/typeVisit";
import type { Appointment, Prescription, PrescriptionLine } from "@/types";

/** إجراء الموعد ← معرّفات الوصفات الجاهزة المناسبة (الأخصّ أولًا). ما لا يطابقه شيء ← لا اقتراح (لا تخمين) */
const BY_PROCEDURE: { test: RegExp; sets: string[]; /** لا يُطبَّق إن طُبّقت وصفة بهذا المعرّف (الجراحي يغني عن البسيط) */ unless?: string }[] = [
  { test: /قلع.*(جراح|عقل)|جراح.*قلع|ضرس\s*عقل|wisdom|surgical/i, sets: ["ext_surgical"] },
  { test: /قلع|extract/i, sets: ["ext_simple"], unless: "ext_surgical" },
  { test: /خراج|التهاب\s*حاد|abscess/i, sets: ["abscess"] },
  { test: /لثة|حول\s*التاج|perio/i, sets: ["perio_acute"] },
  { test: /قرح|aphth/i, sets: ["aphthous"] },
  { test: /فطار|candida/i, sets: ["candida"] },
];

/** الحد الأعلى لما يُقترح (الباقي من «كل الوصفات» في المساعد) */
export const RX_SUGGEST_MAX = 3;

/** الوصفات الجاهزة المقترحة لهذا الموعد: من اسم الإجراء، ثم من نمطه (عصب ← ألم لب). بلا تكرار ولا معرّف غير موجود */
export function rxSetsFor(appt: Pick<Appointment, "procedure" | "extra">, birthYear?: number): RxSet[] {
  const ids: string[] = [];
  const add = (xs: string[]) => xs.forEach((x) => ids.includes(x) || ids.push(x));
  for (const r of BY_PROCEDURE) if (r.test.test(appt.procedure ?? "") && !(r.unless && ids.includes(r.unless))) add(r.sets);
  if (visitTypes(appt as Appointment, birthYear).includes("endo")) add(["pulpitis"]);
  return ids.map((id) => RX_SETS.find((s) => s.id === id)).filter((s): s is RxSet => !!s).slice(0, RX_SUGGEST_MAX);
}

/** ختم الوصفة بالزيارة الجارية: معرّف الزيارة المحجوز عند «بدء الزيارة»؛ بلا معرّف ← لا ختم (وصفة قديمة الشكل) */
export const rxStamp = (appt: Pick<Appointment, "sessionId">): { sessionId?: string } => (appt.sessionId ? { sessionId: appt.sessionId } : {});

/** وصفات هذه الزيارة (بمعرّفها ولمريضها) من الأحدث للأقدم كما تُخزَّن */
export function visitRx(all: Prescription[], appt: Pick<Appointment, "patientId" | "sessionId">): Prescription[] {
  if (!appt.sessionId) return [];
  return all.filter((p) => p.patientId === appt.patientId && p.sessionId === appt.sessionId);
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** أسطر نظيفة للحفظ، دون ما وُصف في هذه الزيارة أصلًا بنفس اسم الدواء (ضغطة مزدوجة/إعادة إضافة). `skipped` = ما حُذف لتكراره */
export function linesToSave(draft: PrescriptionLine[], existing: Prescription[]): { lines: PrescriptionLine[]; skipped: number } {
  const have = new Set(existing.flatMap((p) => p.lines.map((l) => norm(l.drug))));
  const clean = draft.map((l) => ({ drug: l.drug.trim(), dosage: l.dosage.trim() })).filter((l) => l.drug);
  const seen = new Set<string>();
  const lines = clean.filter((l) => {
    const k = norm(l.drug);
    if (have.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { lines, skipped: clean.length - lines.length };
}

/** نص قصير لسطر الوصفة المحفوظة في البطاقة: «أموكسيسيلين، إيبوبروفين» */
export const rxDrugsLine = (p: Pick<Prescription, "lines">): string => p.lines.map((l) => l.drug.trim().split(/\s+/).slice(0, 2).join(" ")).filter(Boolean).join("، ");

// ───────────────────────────── مسودة الوصفة (تبقى بين إغلاق الورقة وفتحها، لا بين تشغيلين للتطبيق)

export type RxDraft = { lines: PrescriptionLine[]; notes: string };
const drafts = new Map<string, RxDraft>();

export const getRxDraft = (apptId: string): RxDraft => drafts.get(apptId) ?? { lines: [], notes: "" };

/** يحفظ المسودة؛ فارغة تمامًا ← تُحذف */
export function setRxDraft(apptId: string, d: RxDraft): void {
  if (!d.lines.some((l) => l.drug.trim() || l.dosage.trim()) && !d.notes.trim()) drafts.delete(apptId);
  else drafts.set(apptId, d);
}
export const clearRxDraft = (apptId: string): void => void drafts.delete(apptId);

/** هل في المسودة دواء مكتوب لم يُحفظ؟ (يُنبَّه قبل إنهاء الزيارة) */
export const rxDraftPending = (apptId: string): boolean => getRxDraft(apptId).lines.some((l) => l.drug.trim());
