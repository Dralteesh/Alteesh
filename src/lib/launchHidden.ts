/**
 * ميزات مخفية من القوائم عند الإطلاق (قرار المالك 2026-12-21). الكود والبيانات باقيان؛
 * لإظهار ميزة غيّر قيمتها إلى false. الإخفاء من نقاط الدخول فقط (الرئيسية، الأدوات، المنبّهات، الإعدادات).
 * يغطيه scripts/test-launch-hidden.ts.
 */
export const LAUNCH_HIDDEN = {
  /** المعرفة وملفات ZIM */
  knowledge: true,
  /** أماكني */
  places: true,
  /** النوم (التتبع والتقرير) */
  sleep: true,
  /** قسم إشعارات ساعة Xiaomi فقط (الودجت واختبار الإشعارات والبطارية تبقى) */
  watch: true,
  /** واجهة Planner (B01). شكل Bento في العيادة يبقى متاحًا */
  planner: true,
} as const;

/** الواجهة المعمول بها: الاختيار المحفوظ لا يُمسّ، ويعود إن أُظهرت Planner */
export function effectiveUiMode(mode: "planner" | "classic"): "planner" | "classic" {
  return LAUNCH_HIDDEN.planner ? "classic" : mode;
}

export type LaunchHiddenKey = keyof typeof LAUNCH_HIDDEN;

/** كتل الرئيسية المخفية */
export function isHiddenBlock(id: string): boolean {
  return (id === "knowledge" && LAUNCH_HIDDEN.knowledge) || (id === "places" && LAUNCH_HIDDEN.places);
}

/** مسار شاشة مخفية؟ (يُستعمل لتصفية قوائم الأدوات) */
export function isHiddenRoute(path: string): boolean {
  const p = path.split("?")[0];
  if (LAUNCH_HIDDEN.knowledge && (p === "/knowledge" || p === "/knowledge-read" || p === "/zim" || p === "/zim-read")) return true;
  if (LAUNCH_HIDDEN.places && p === "/places") return true;
  if (LAUNCH_HIDDEN.sleep && (p === "/sleep" || p === "/sleep-track" || p === "/sleep-report")) return true;
  return false;
}
