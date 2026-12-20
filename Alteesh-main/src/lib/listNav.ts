/** تنقّل بالأسهم داخل قائمة (نقي، يُختبر في Node). يُستعمل في قائمة المرضى على ويندوز. */

/** الفهرس التالي بعد الإزاحة delta. يتوقف عند الطرفين (لا يلتفّ) كي لا يقفز المستخدم من آخر القائمة لأولها. -1 = لا عناصر */
export function stepIndex(len: number, cur: number, delta: number): number {
  if (len <= 0) return -1;
  if (cur < 0) return delta > 0 ? 0 : len - 1;
  return Math.min(len - 1, Math.max(0, cur + delta));
}

/** عدد الصفوف الواجب عرضها ليظهر الصف index، مع إبقاء العرض التدريجي بدفعات page */
export function shownFor(index: number, shown: number, page: number): number {
  if (index < shown) return shown;
  return Math.ceil((index + 1) / page) * page;
}

/** موضع التمرير الجديد ليبقى الصف ظاهرًا (null = لا حاجة). top/h للصف، y/viewH للنافذة */
export function scrollToReveal(top: number, h: number, y: number, viewH: number): number | null {
  if (top < y) return Math.max(0, top);
  if (top + h > y + viewH) return top + h - viewH;
  return null;
}
