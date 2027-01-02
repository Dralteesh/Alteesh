import type { ClinicRole } from "@/lib/account/clinicOrg";

/**
 * صلاحيات العيادة. يجب أن تطابق الدالة private.clinic_can وما حولها في supabase/migrations/0022_member_permissions.sql
 * (الخادم هو المرجع؛ هذا للواجهة فقط، ويفحص scripts/tests/account/test-permissions.ts أن المجالات والقوالب متطابقة حرفيًا).
 *
 * النموذج: كل جدول ينتمي إلى «مجال» (AREAS). لكل دور قالب افتراضي (ROLE_TEMPLATE): مجال ← مستوى (0 لا، 1 يرى، 2 يعدّل).
 * وللمالك أن يخصّص عضوًا بعينه (Grants): مجال ← مستوى، يتقدّم على قالب دوره. المالك دائمًا كل شيء ولا يُخصَّص.
 * المفتاح الخاص "@analytics": الربح والإحصاءات (مجال analytics، مستواه 0 أو 1).
 */

export type AreaId =
  | "patients" | "appointments" | "sessions" | "lab"
  | "payments" | "plans" | "prices" | "expenses" | "analytics"
  | "rx" | "medical" | "consents" | "sterilization" | "drugs"
  | "inventory" | "settings";
export type Level = 0 | 1 | 2;
export type Grants = Partial<Record<AreaId, Level>>;
/** من يُسأل عنه: دور فقط، أو دور مع تخصيصه (ClinicInfo يصلح كما هو)، أو لا شيء (= الوضع المحلي بلا قيود) */
export type Who = ClinicRole | { role: ClinicRole; grants?: Grants | null } | null | undefined;

export type AreaDef = { id: AreaId; label: string; group: string; tables: string[]; max: 1 | 2 };

export const AREA_GROUPS = ["العمل اليومي", "المال", "الطبي", "المخزون والعيادة"] as const;

export const AREAS: AreaDef[] = [
  { id: "patients", label: "ملفات المرضى", group: "العمل اليومي", tables: ["clinic_patients"], max: 2 },
  { id: "appointments", label: "المواعيد و«يحتاجون موعدًا»", group: "العمل اليومي", tables: ["clinic_appointments", "clinic_waitlist"], max: 2 },
  { id: "sessions", label: "الجلسات والعلاج", group: "العمل اليومي", tables: ["clinic_sessions"], max: 2 },
  { id: "lab", label: "طلبات المخبر", group: "العمل اليومي", tables: ["clinic_lab_orders"], max: 2 },
  { id: "payments", label: "الدفعات والفواتير والأقساط", group: "المال", tables: ["clinic_payments", "clinic_invoices", "clinic_install_plans"], max: 2 },
  { id: "plans", label: "خطط العلاج والحزم", group: "المال", tables: ["clinic_treatment_plans", "clinic_packages"], max: 2 },
  { id: "prices", label: "قائمة الأسعار", group: "المال", tables: ["clinic_price_list"], max: 2 },
  { id: "expenses", label: "المصاريف", group: "المال", tables: ["clinic_expenses"], max: 2 },
  { id: "analytics", label: "الربح والإحصاءات", group: "المال", tables: ["@analytics"], max: 1 },
  { id: "rx", label: "الوصفات", group: "الطبي", tables: ["clinic_prescriptions"], max: 2 },
  { id: "medical", label: "اللثة والفحوص والتقويم", group: "الطبي", tables: ["clinic_perio_charts", "clinic_dental_exams", "clinic_ortho_cases"], max: 2 },
  { id: "consents", label: "الموافقات", group: "الطبي", tables: ["clinic_consents"], max: 2 },
  { id: "sterilization", label: "التعقيم", group: "الطبي", tables: ["clinic_sterilization"], max: 2 },
  { id: "drugs", label: "كتالوج الأدوية", group: "الطبي", tables: ["clinic_drugs"], max: 2 },
  { id: "inventory", label: "المخزون", group: "المخزون والعيادة", tables: ["clinic_inventory", "clinic_stock_moves"], max: 2 },
  { id: "settings", label: "إعدادات العيادة", group: "المخزون والعيادة", tables: ["clinic_settings"], max: 2 },
];

export const AREA_IDS: AreaId[] = AREAS.map((a) => a.id);
const AREA_OF: Record<string, AreaId> = Object.fromEntries(AREAS.flatMap((a) => a.tables.map((t) => [t, a.id])));

export const LEVEL_LABEL: Record<Level, string> = { 0: "لا", 1: "يرى", 2: "يعدّل" };

const all = (n: Level): Record<AreaId, Level> => Object.fromEntries(AREA_IDS.map((a) => [a, n])) as Record<AreaId, Level>;
const tpl = (over: Partial<Record<AreaId, Level>>, base: Level = 0): Record<AreaId, Level> => ({ ...all(base), ...over });

/** قالب كل دور (المالك خارجه: كل شيء دائمًا). مجال غائب = 0 */
export const ROLE_TEMPLATE: Record<Exclude<ClinicRole, "owner">, Record<AreaId, Level>> = {
  doctor: all(2),
  secretary: tpl({ patients: 2, appointments: 2, sessions: 2, payments: 2, lab: 2, inventory: 2, plans: 1, prices: 1, expenses: 1, drugs: 1, settings: 1 }),
  assistant: tpl({ patients: 1, appointments: 1, prices: 1, lab: 1, inventory: 1, drugs: 1, sterilization: 1, settings: 1 }),
  nurse: tpl({ patients: 2, appointments: 1, sessions: 2, lab: 1, inventory: 2, drugs: 1, rx: 1, medical: 2, consents: 1, sterilization: 2, settings: 1 }),
};

/** قالب الدور (المالك = كل المجالات 2) */
export const roleTemplate = (role: ClinicRole): Record<AreaId, Level> => (role === "owner" ? all(2) : ROLE_TEMPLATE[role] ?? all(0));

/** يقبل من الخادم/التخزين مفاتيح معروفة بمستويات 0..2 فقط، ويهمل الباقي */
export function parseGrants(raw: unknown): Grants {
  const out: Grants = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if ((AREA_IDS as string[]).includes(k) && (v === 0 || v === 1 || v === 2)) out[k as AreaId] = v;
  }
  return out;
}

/** المستوى الفعلي لمجال: التخصيص ثم القالب */
export function levelOf(role: ClinicRole, grants: Grants | null | undefined, area: AreaId): Level {
  if (role === "owner") return 2;
  return grants?.[area] ?? ROLE_TEMPLATE[role]?.[area] ?? 0;
}

/** المستويات الفعلية كلها (لعرضها في المحرّر) */
export const effectiveLevels = (role: ClinicRole, grants: Grants | null | undefined): Record<AreaId, Level> =>
  Object.fromEntries(AREA_IDS.map((a) => [a, levelOf(role, grants, a)])) as Record<AreaId, Level>;

/** من مستويات كاملة إلى تخصيص مختصر: ما يخالف قالب الدور فقط (فارغ = لا تخصيص) */
export function diffFromTemplate(role: ClinicRole, levels: Record<AreaId, Level>): Grants {
  const base = roleTemplate(role);
  const out: Grants = {};
  for (const a of AREA_IDS) if (levels[a] !== base[a]) out[a] = levels[a];
  return out;
}

/** يرى المبالغ من فُتح له أي من: الدفعات، الخطط، الأسعار */
export const canSeeMoney = (who: Who): boolean => ["clinic_payments", "clinic_treatment_plans", "clinic_price_list"].some((t) => canAccess(who, t));

export function canAccess(who: Who, table: string, write = false): boolean {
  if (!who) return true; // بلا حساب/عيادات (وضع محلي): لا قيود
  const role = typeof who === "string" ? who : who.role;
  const grants = typeof who === "string" ? null : who.grants;
  if (role === "owner") return true;
  const area = AREA_OF[table];
  if (!area) return role === "doctor"; // جدول خارج المجالات: الطبيب فقط
  return levelOf(role, grants, area) >= (write ? 2 : 1);
}

/** مسار شاشة ← الجدول الذي تعتمد عليه (لإخفاء الأدوات وحجب الشاشات) */
export const PATH_TABLE: Record<string, string> = {
  "/clinic/patients": "clinic_patients",
  "/clinic/ortho": "clinic_ortho_cases",
  "/clinic/perio": "clinic_perio_charts",
  "/clinic/exams": "clinic_dental_exams",
  "/clinic/diagnosis": "clinic_patients",
  "/clinic/diagnosis-catalog": "clinic_patients",
  "/clinic/consents": "clinic_consents",
  "/clinic/prescription-form": "clinic_prescriptions",
  "/clinic/sterilization": "clinic_sterilization",
  "/clinic/profit": "@analytics",
  "/clinic/insights": "@analytics",
  "/clinic/expenses": "clinic_expenses",
  "/clinic/invoices": "clinic_invoices",
  "/clinic/installments": "clinic_install_plans",
  "/clinic/link-payments": "clinic_payments",
  "/clinic/link-appts": "clinic_appointments",
  "/clinic/templates": "clinic_sessions",
  "/clinic/reports": "clinic_payments",
  "/clinic/daily-close": "clinic_payments",
  "/clinic/visit": "clinic_sessions",
};
