// ويندوز (ويب): الاتجاه يُضبط على مستوى الصفحة، فلا حاجة لإعادة تشغيل كما على الهاتف.
// react-native-web يعيد I18nManager.isRTL دائمًا false فكانت تظهر لافتة «أغلق التطبيق وافتحه».
export function setupRTL(): boolean {
  if (typeof document !== "undefined") {
    document.documentElement.dir = "rtl";
    document.documentElement.lang = "ar";
  }
  return true;
}

/** محاذاة نص الحقول حسب الاتجاه الحالي */
export function inputAlign(): "left" | "right" {
  return "right";
}

/** موضع زر عائم: أسفل يسار في RTL (معيار Material) */
export function fabSide(): { left: number } | { right: number } {
  return { left: 20 };
}
