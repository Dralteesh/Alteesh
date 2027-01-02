import { useUiPrefs } from "@/store/settings/useUiPrefs";

/** هل «ألوان أنواع المرضى» مفعّلة؟ (اختيار الطبيب من «شكل التطبيق»؛ مطفأة افتراضيًا) */
export const useTypeColors = (): boolean => useUiPrefs((s) => s.typeColors);
