/** إعادة عنصر محذوف إلى مكانه الأصلي في القائمة (دالة نقية، بلا اعتماد على React Native). */
export function restoreAt<T extends { id: string }>(list: T[], item: T, index: number): T[] {
  if (list.some((x) => x.id === item.id)) return list; // عاد بطريقة أخرى: لا تكرار
  const i = Math.max(0, Math.min(Number.isFinite(index) ? index : 0, list.length));
  return [...list.slice(0, i), item, ...list.slice(i)];
}
