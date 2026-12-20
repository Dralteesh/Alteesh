/**
 * متى نفرّغ الكتابة المشفّرة؟ «هدوء» بدل «بعد أول تغيير»:
 * كل تغيير جديد يؤجّل التفريغ (quiet)، وبحدّ أقصى maxWait منذ أول تغيير غير محفوظ حتى لا يطول الانتظار.
 * هكذا لا يُشفَّر ملف العيادة كله أثناء متابعة المستخدم للنقر، بل بعد أن يتوقف لحظة.
 */
export const FLUSH_QUIET_MS = 1200;
export const FLUSH_MAX_WAIT_MS = 8000;

export function flushDelay(now: number, firstPendingAt: number, quiet = FLUSH_QUIET_MS, maxWait = FLUSH_MAX_WAIT_MS): number {
  if (!firstPendingAt) return quiet;
  return Math.max(0, Math.min(quiet, maxWait - (now - firstPendingAt)));
}
