/**
 * ألوان الأنواع (اقتراح أ9) — اختيارية حسب تفضيل الطبيب (تفضيل `typeColors` في «شكل التطبيق»، مطفأة افتراضيًا).
 * المصدر الوحيد للألوان هو `PATIENT_TYPES[k].hex` في patientType.ts. هنا فقط: متى نُظهرها ولأي نوع.
 */
import { procedureTypes, PATIENT_TYPES, type PatientTypeKey } from "@/lib/patients/patientType";

/** لون النوع إن كانت الألوان مفعّلة، وإلا undefined (فيعرض المكان شكله المحايد المعتاد) */
export const typeHex = (k: PatientTypeKey | undefined, on: boolean): string | undefined => (on && k ? PATIENT_TYPES[k].hex : undefined);

/** لون آخر إجراء لمريض (للقوائم): النوع الأول الذي يوحي به اسم الإجراء، أو undefined */
export function procedureHex(procedure: string | undefined, on: boolean): string | undefined {
  if (!on) return undefined;
  const k = procedureTypes(procedure)[0];
  return k ? PATIENT_TYPES[k].hex : undefined;
}
