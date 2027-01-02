import { densityScale, type DensityScale } from "@/lib/theme/uiPrefs";
import { useUiPrefs } from "@/store/settings/useUiPrefs";

/** قياسات كثافة العرض الحالية (أ10): تتحدّث فورًا عند تغيير الإعداد وتخدم الواجهتين الكلاسيكية وbento */
export function useDensity(): DensityScale {
  return densityScale(useUiPrefs((s) => s.density));
}
