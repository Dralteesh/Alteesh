/**
 * ترحيل الإعدادات المحفوظة (منطق نقي قابل للاختبار).
 * - uiMode/uiFallback: حقلان قديمان لواجهة المخطِّط المحذوفة، يسقطان.
 * - clinicUi: Bento هو المعتمد؛ أي قيمة «classic» محفوظة تُرحَّل إلى «bento» (الكلاسيكي مجمَّد ولا مبدّل له).
 */
export function migrateSettings<T extends Record<string, unknown>>(persisted: T | null | undefined): Omit<T, "uiMode" | "uiFallback"> {
  const { uiMode: _legacyUi, uiFallback: _legacyFb, ...p } = (persisted ?? {}) as T & { uiMode?: unknown; uiFallback?: unknown };
  if ("clinicUi" in p && p.clinicUi !== "bento") (p as Record<string, unknown>).clinicUi = "bento";
  return p as Omit<T, "uiMode" | "uiFallback">;
}
