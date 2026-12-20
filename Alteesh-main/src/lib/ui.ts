import { router } from "expo-router";
import { useSettings } from "@/store/useSettings";
import { themeColor } from "@/lib/themePalettes";

/** التبديل بين الواجهة الجديدة والكلاسيكية (يُحفظ الاختيار ويُعتمد عند الفتح التالي) */
export function switchUi(mode: "planner" | "classic") {
  useSettings.getState().update({ uiMode: mode });
  router.replace((mode === "planner" ? "/planner/home" : "/") as never);
}

/** خلفية الشاشات المحايدة بحسب الواجهة المعتمدة */
export function screenBg(): string {
  return useSettings.getState().uiMode === "planner" ? "#EAF3FC" : themeColor("page") ?? "#F4F4F4";
}
