import type { ClinicRole } from "@/lib/clinicOrg";

/**
 * صلاحيات أدوار العيادة. يجب أن تطابق دالة private.clinic_can في supabase/migrations/0014 (وأحدث نسخة لها في 0017) (الخادم هو المرجع؛ هذا للواجهة فقط).
 * المفتاح الخاص "@analytics": الربح والإحصاءات (للمالك والطبيب فقط).
 */
const OPS_RW = new Set([
  "clinic_patients", "clinic_appointments", "clinic_sessions", "clinic_payments", "clinic_waitlist",
  "clinic_lab_orders", "clinic_invoices", "clinic_install_plans", "clinic_inventory", "clinic_stock_moves",
]);
const SEC_READ = new Set(["clinic_price_list", "clinic_packages", "clinic_treatment_plans", "clinic_expenses", "clinic_drugs", "clinic_settings"]);
const ASSISTANT_READ = new Set([
  "clinic_patients", "clinic_appointments", "clinic_waitlist", "clinic_lab_orders", "clinic_inventory",
  "clinic_stock_moves", "clinic_sterilization", "clinic_drugs", "clinic_price_list", "clinic_settings",
]);

export function canAccess(role: ClinicRole | null | undefined, table: string, write = false): boolean {
  if (!role) return true; // بلا حساب/عيادات (وضع محلي): لا قيود
  if (role === "owner" || role === "doctor") return true;
  if (table === "@analytics") return false;
  if (role === "secretary") return OPS_RW.has(table) || (SEC_READ.has(table) && !write);
  if (role === "assistant") return !write && ASSISTANT_READ.has(table);
  return false;
}

/** مسار شاشة ← الجدول الذي تعتمد عليه (لإخفاء الأدوات وحجب الشاشات) */
export const PATH_TABLE: Record<string, string> = {
  "/clinic/patients": "clinic_patients",
  "/clinic/ortho": "clinic_ortho_cases",
  "/clinic/perio": "clinic_perio_charts",
  "/clinic/exams": "clinic_dental_exams",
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
