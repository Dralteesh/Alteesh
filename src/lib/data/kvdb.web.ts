// ويندوز: التخزين على قرص الكمبيوتر عبر العملية الرئيسية (desktop/store.js).
// في المتصفح (آيفون): IndexedDB مشفّرة (web/idbStore). وبلا أيٍّ منهما: الذاكرة فقط.
type Bridge = { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> };
const bridge = (): Bridge | undefined => (globalThis as any).planner?.kv;
const idb = require("../../web/idbStore");
const store = (): Bridge | undefined => bridge() ?? (idb.available() ? idb : undefined);
const mem = new Map<string, string>();

export async function kvGet(key: string): Promise<string | null> {
  const b = store();
  return b ? b.get(key) : mem.get(key) ?? null;
}
export async function kvSet(key: string, value: string): Promise<void> {
  const b = store();
  if (b) await b.set(key, value);
  else mem.set(key, value);
}
export async function kvRemove(key: string): Promise<void> {
  const b = store();
  if (b) await b.remove(key);
  else mem.delete(key);
}
/** مسح كل القيم (مسح الجهاز). في ويندوز الجسر لا يدعمه */
export async function kvClear(): Promise<void> {
  if (bridge()) throw new Error("kvClear غير مدعوم على ويندوز");
  if (idb.available()) await idb.clear();
  else mem.clear();
}
