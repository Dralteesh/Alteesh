/** بطاقة العصب في «الجلسة الجارية» (الدفعة 3): دوال نقية بلا React ولا مخازن */
import { normalizeCanals } from "@/lib/dental/endoCanals";
import type { ApptExtra, EndoCanal } from "@/types";

/** مواد شائعة تُختار بضغطة (اختياري؛ تُحفظ في `extra.endo.material` وللطبيب أن يتركها فارغة) */
export const ENDO_MATERIALS = ["غوتا بيركا", "هيدروكسيد الكالسيوم", "MTA"];

/**
 * هل يلزم حفظ القنوات؟ نعم إن وُجدت قناة صالحة تخالف المحفوظ. القائمة الفارغة لا تحفظ أبدًا
 * (الحفظ التلقائي لا يمحو قياسات سنّ محفوظة بضغطة «حذف» خاطئة؛ المحو من نافذة «قياسات الأقنية» في ملف المريض).
 */
export function canalsChanged(rows: EndoCanal[], saved: EndoCanal[] | undefined): boolean {
  const next = normalizeCanals(rows);
  return next.length > 0 && JSON.stringify(next) !== JSON.stringify(saved ?? []);
}

/** يدمج حقول العصب في إعدادات الموعد دون المساس ببقية الأنماط؛ القيمة الفارغة تمسح الحقل */
export function withEndoExtra(extra: ApptExtra | undefined, patch: { canals?: string | null; material?: string | null }): ApptExtra {
  const endo: Record<string, unknown> = { ...(extra?.endo ?? {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (v === null || v === "") delete endo[k];
    else endo[k] = v;
  }
  const out: ApptExtra = { ...(extra ?? {}) };
  if (Object.keys(endo).length) out.endo = endo as ApptExtra["endo"];
  else delete out.endo;
  return out;
}

/** رقم السنّ من الإدخال: أرقام لاتينية فقط (يقبل العربية) */
export const cleanTooth = (v: string): string => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/\D/g, "").slice(0, 2);
