// المرحلة 1: ذاكرة مؤقتة فقط (بيانات تجريبية). الحفظ المشفّر على القرص في المرحلة 2.
const mem = new Map<string, string>();
export async function kvGet(key: string): Promise<string | null> {
  return mem.get(key) ?? null;
}
export async function kvSet(key: string, value: string): Promise<void> {
  mem.set(key, value);
}
export async function kvRemove(key: string): Promise<void> {
  mem.delete(key);
}
