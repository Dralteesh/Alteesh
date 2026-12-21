import { stable, type Item } from "@/lib/syncMerge";
import { canAccess, type Who } from "@/lib/permissions";

/** حقل وهمي لتعارض «حذف مقابل تعديل» (الحالة تخص السجل كله لا حقلًا بعينه) */
export const DELETE_FIELD = "$delete";

/**
 * - deleted-by-them: حذفه الجهاز الآخر وعدّلته هنا ← بقي عندك وسيُرفع (التعديل يغلب الحذف). theirs غير معرّف.
 * - deleted-by-me: حذفته هنا وعدّله الجهاز الآخر ← الحذف هو الذي سيُرفع، وفي theirs نسخة الجهاز الآخر كاملة لاسترجاعها.
 */
export type DeleteKind = "deleted-by-them" | "deleted-by-me";

/** تعارض مزامنة: حقل عُدّل على جهازين بقيمتين مختلفتين، فاز المحلي وبقيت قيمة الجهاز الآخر هنا لمن يريدها */
export type SyncConflict = {
  /** يوجد فقط في تعارض الحذف مقابل التعديل (field = DELETE_FIELD) */
  kind?: DeleteKind;
  key: string;
  table: string;
  /** null = جدول شخصي، وإلا معرّف العيادة */
  scope: string | null;
  itemId: string;
  field: string;
  /** وصف السجل للعرض (مثل: مريض • اسمه) */
  label: string;
  mine: unknown;
  theirs: unknown;
  at: number;
};

export const MAX_CONFLICTS = 100;
export const MAX_AGE_MS = 30 * 86400000;

export const conflictKey = (table: string, scope: string | null, id: string, field: string) => `${table}|${scope ?? ""}|${id}|${field}`;

/** يضيف تعارضات جديدة: نفس الحقل وقيمة الآخر نفسها لا يتكرر، وقيمة جديدة تحلّ محل القديمة؛ ويقصّ بالعمر والعدد */
export function mergeConflictLog(cur: SyncConflict[], incoming: SyncConflict[], now: number): SyncConflict[] {
  const map = new Map<string, SyncConflict>();
  for (const c of cur) if (now - c.at <= MAX_AGE_MS) map.set(c.key, c);
  for (const c of incoming) {
    const old = map.get(c.key);
    if (old && stable(old.theirs) === stable(c.theirs)) continue;
    map.set(c.key, { ...c, at: now });
  }
  return [...map.values()].sort((a, b) => b.at - a.at).slice(0, MAX_CONFLICTS);
}

const TABLES: Record<string, string> = {
  clinic_patients: "مريض",
  clinic_appointments: "موعد",
  clinic_sessions: "جلسة",
  clinic_payments: "دفعة",
  clinic_treatment_plans: "خطة علاج",
  clinic_expenses: "مصروف",
  clinic_drugs: "دواء",
  clinic_prescriptions: "وصفة",
  clinic_inventory: "مخزون",
  clinic_lab_orders: "طلب مخبر",
  planner_events: "حدث",
  planner_tasks: "مهمة",
  planner_notes: "ملاحظة",
  planner_alarms: "منبّه",
  countdowns: "عدّاد",
};
export const tableLabel = (t: string) => TABLES[t] ?? t;

const FIELDS: Record<string, string> = {
  name: "الاسم", phone: "الهاتف", birthYear: "سنة الميلاد", gender: "الجنس", status: "الحالة", fileNumber: "رقم الملف",
  medicalAlerts: "تنبيهات طبية", alertFlags: "التنبيهات المصنّفة", tags: "الوسوم", notes: "ملاحظات", note: "ملاحظة",
  teeth: "مخطط الأسنان", toothNotes: "ملاحظات الأسنان", endoCanals: "قياسات الأقنية", eruption: "بزوغ الأسنان", date: "التاريخ", startTime: "وقت البدء", durationMin: "المدة (دقيقة)",
  procedure: "الإجراء", amount: "المبلغ", cost: "التكلفة", title: "العنوان", done: "منجز", dueDate: "تاريخ الاستحقاق",
  patientId: "المريض", planId: "الخطة", dentition: "نوع الأسنان", sessionId: "الزيارة", appointmentId: "الموعد",
};
export const fieldLabel = (f: string) => FIELDS[f] ?? f;

/** نص قصير لعرض قيمة حقل */
export function valueText(v: unknown, max = 90): string {
  let s: string;
  if (v === undefined || v === null || v === "") s = "(فارغ)";
  else if (typeof v === "boolean") s = v ? "نعم" : "لا";
  else if (typeof v === "string" || typeof v === "number") s = String(v);
  else s = stable(v);
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

/**
 * ماذا يفعل «استعمل الأخرى»؟ (منطق نقي؛ cur = السجل المحلي الحالي إن وُجد)
 * - حقل عادي: يضع قيمة الآخر في السجل (إن حُذف السجل محليًا لا شيء يُطبَّق).
 * - deleted-by-them: يحذف السجل محليًا (فيُرفع الحذف).
 * - deleted-by-me: يسترجع نسخة الجهاز الآخر (فتُرفع بدل الحذف). إن أعاد المستخدم السجل بنفسه تُستبدل نسخته بها.
 */
export function resolutionPlan(c: SyncConflict, cur: Item | undefined): { ok: false } | { ok: true; ups: Item[]; rm: string[] } {
  if (c.kind === "deleted-by-them") return cur ? { ok: true, ups: [], rm: [c.itemId] } : { ok: false };
  if (c.kind === "deleted-by-me") {
    const t = c.theirs as Item | undefined;
    return t && typeof t === "object" ? { ok: true, ups: [{ ...t, id: c.itemId }], rm: [] } : { ok: false };
  }
  if (!cur) return { ok: false };
  const next: Item = { ...cur };
  if (c.theirs === undefined) delete next[c.field];
  else next[c.field] = c.theirs;
  return { ok: true, ups: [next], rm: [] };
}

/** ما يظهر من التعارضات: الشخصية وعيادتك النشطة فقط، وجداول العيادة لمن يملك قراءتها (نقي، يستعمله useVisibleConflicts) */
export function visibleConflicts(items: SyncConflict[], active: (Exclude<Who, string | null> & { id: string }) | null): SyncConflict[] {
  return items.filter((c) => (c.scope === null || c.scope === active?.id) && (!c.table.startsWith("clinic_") || canAccess(active, c.table)));
}
