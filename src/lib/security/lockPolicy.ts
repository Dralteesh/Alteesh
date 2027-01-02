/** سياسة قفل التطبيق بعد الغياب (منطق نقي بلا اعتماد على React Native) */

export const LOCK_DELAYS = [
  { sec: 0, label: "فورًا" },
  { sec: 30, label: "30 ثانية" },
  { sec: 60, label: "دقيقة" },
  { sec: 300, label: "5 دقائق" },
  { sec: 900, label: "15 دقيقة" },
] as const;

/** الافتراضي = السلوك القديم (نصف دقيقة) */
export const DEFAULT_LOCK_DELAY_SEC = 30;

/** قيمة غير معروفة أو فاسدة (نسخة قديمة، تخزين تالف) ترجع للافتراضي */
export function normalizeLockDelay(v: unknown): number {
  return LOCK_DELAYS.some((d) => d.sec === v) ? (v as number) : DEFAULT_LOCK_DELAY_SEC;
}

/**
 * هل نقفل عند العودة؟ leftAt = لحظة الذهاب للخلفية (ms) أو null إن لم تُسجَّل.
 * المهلة 0 تقفل دائمًا. ساعة رجعت للوراء (فرق سالب) تقفل احتياطًا: لا نثق بها لتمديد المهلة.
 */
export function shouldLock(leftAt: number | null, now: number, delaySec: unknown): boolean {
  if (leftAt === null) return false;
  const delay = normalizeLockDelay(delaySec);
  if (delay === 0) return true;
  const elapsed = now - leftAt;
  return elapsed < 0 || elapsed > delay * 1000;
}
