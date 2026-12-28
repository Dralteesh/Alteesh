import type { Settings } from "@/types";

/**
 * إعدادات «العيادة» (مشتركة بين كل أعضائها) مقابل الإعدادات «الشخصية» (لكل مستخدم).
 * الأولى تُزامَن في الجدول clinic_settings بمفتاح clinic_id فتتبدّل مع العيادة النشطة ويراها الجميع بالقيم نفسها.
 * الثانية (الصلاة، الواجهة، اسم الطبيب، المنبّهات...) تبقى في user_settings.
 *
 * ملاحظات:
 *  - docSeq (عدّاد ترقيم المستندات) بقي شخصيًا عمدًا: السكرتارية تُصدر فواتير لكنها لا تكتب في clinic_settings.
 *  - doctorName شخصي: كل طبيب باسمه على وصفاته.
 *  - الموجود هنا يجب أن يطابق مفاتيح 0017_clinic_settings.sql (القائمة البيضاء في الترحيل).
 */
export const CLINIC_SETTING_KEYS = [
  "clinicName",
  "clinicLogo",
  "clinicPhone",
  "clinicAddress",
  "clinicLicense",
  "clinicSpecialty",
  "clinicStamp",
  "docLang",
  "currency",
  "usdRate",
  "workDays",
  "workFrom",
  "workTo",
  // قفل مالي وهدف ونسب دخل: للعيادة كلها، يكتبها المالك والطبيب فقط (0018)
  "closedThrough",
  "collectionGoal",
  "incomeSplit",
  // خطة العلاج ببنود: تستعملها العيادة أو لا (0027)
  "usePlans",
] as const satisfies readonly (keyof Settings)[];

export type ClinicSettingKey = (typeof CLINIC_SETTING_KEYS)[number];

const CLINIC_SET: ReadonlySet<string> = new Set(CLINIC_SETTING_KEYS);

export const isClinicSettingKey = (k: string): k is ClinicSettingKey => CLINIC_SET.has(k);

/** الحقول الخاصة بالعيادة فقط من كائن إعدادات (أو صف سحابي) */
export function pickClinic(src: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k of CLINIC_SETTING_KEYS) if (src[k] !== undefined) out[k] = src[k];
  return out;
}

/** كل الحقول عدا حقول العيادة (ما يبقى في user_settings) */
export function omitClinic<T extends Record<string, any>>(src: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k of Object.keys(src)) if (!CLINIC_SET.has(k)) out[k] = src[k];
  return out;
}
