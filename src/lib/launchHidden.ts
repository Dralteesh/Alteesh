/**
 * ميزات مخفية من القوائم عند الإطلاق (قرار المالك 2026-12-21). الكود والبيانات باقيان؛
 * لإظهار ميزة غيّر قيمتها إلى false. الإخفاء من نقاط الدخول فقط (الأدوات، الإعدادات).
 * بعد حذف النوم والمنبّهات والمعرفة والأماكن لم تبقَ كتل ولا مسارات مخفية؛ الآلية باقية للمستقبل.
 * يغطيه scripts/test-launch-hidden.ts.
 */
export const LAUNCH_HIDDEN = {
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

/** كتل الرئيسية المخفية (لا شيء حاليًا) */
export function isHiddenBlock(_id: string): boolean {
  return false;
}

/** مسار شاشة مخفية؟ (يُستعمل لتصفية قوائم الأدوات؛ لا شيء حاليًا) */
export function isHiddenRoute(_path: string): boolean {
  return false;
}
