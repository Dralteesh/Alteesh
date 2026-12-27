// ثوابت وأدوات شاشة الإعداد الأولي (onboarding)

// join/me: مسار المدعو (سكرتيرة أو طبيب) — لا يُنشئ عيادة: يأخذ بيانات العيادة ودوره من الدعوة
export type Step = "account" | "join" | "me" | "clinic" | "work" | "prayer" | "ui" | "app";
export const STEPS: Step[] = ["account", "clinic", "work", "prayer", "ui", "app"];

export const DAYS = [
  { d: 6, label: "السبت" },
  { d: 0, label: "الأحد" },
  { d: 1, label: "الإثنين" },
  { d: 2, label: "الثلاثاء" },
  { d: 3, label: "الأربعاء" },
  { d: 4, label: "الخميس" },
  { d: 5, label: "الجمعة" },
];
export const FROM_OPTS = ["07:00", "08:00", "09:00", "10:00", "11:00"];
export const TO_OPTS = ["14:00", "16:00", "18:00", "20:00", "22:00"];

export const CURRENCIES = ["ل.س", "$", "ر.س", "د.أ", "د.ك", "د.إ", "ج.م", "د.ع", "ل.ل", "ر.ق"];

/** أرقام عربية/فارسية → لاتينية، ثم رقم أو 0 */
export function toNum(v: string): number {
  const latin = v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const n = Number(latin.replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** الحد الأدنى من الجلسة الذي تحتاجه خطوات الإعداد */
export type SessionLike = { user: { id: string; email?: string | null } } | null;
