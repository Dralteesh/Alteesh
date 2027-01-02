import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import type { TreatmentPlan } from "@/types";

const NONE: TreatmentPlan[] = [];

/** هل تستعمل العيادة خطة العلاج ببنود؟ (إعدادات العيادة) */
export const usePlansOn = (): boolean => useSettings((s) => s.usePlans !== false);

/** خطط العلاج كما تراها الواجهة: فارغة حين تُطفأ الخطة (البيانات تبقى محفوظة) */
export function useActivePlans(): TreatmentPlan[] {
  const on = usePlansOn();
  const plans = useClinic((s) => s.plans);
  return on ? plans : NONE;
}
