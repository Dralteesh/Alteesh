import { useColorScheme } from "react-native";
import { setDark } from "@/lib/theme/themeMode";
import { useSettings } from "@/store/settings/useSettings";

/**
 * يحسب هل الوضع ليلي الآن (حسب الإعداد أو حسب الجهاز) ويضبط الحالة العامة أثناء الرسم
 * قبل رسم المكوّنات الأبناء. استدعِه في الجذر فقط ليُعاد رسم الشجرة عند التبديل.
 */
export function useIsDark(): boolean {
  const mode = useSettings((s) => s.themeMode ?? "light");
  const scheme = useColorScheme();
  const v = mode === "dark" || (mode === "system" && scheme === "dark");
  setDark(v);
  return v;
}
