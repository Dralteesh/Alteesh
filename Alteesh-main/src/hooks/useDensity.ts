import { densityScale, type DensityScale } from "@/lib/uiPrefs";
import { useUiPrefs } from "@/store/useUiPrefs";

/** قياسات كثافة العرض الحالية (أ10): تتحدّث فورًا عند تغيير الإعداد وتخدم الواجهتين الكلاسيكية وbento */
export function useDensity(): DensityScale {
  return densityScale(useUiPrefs((s) => s.density));
}
