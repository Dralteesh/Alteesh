// ويندوز: التخزين على قرص الكمبيوتر عبر العملية الرئيسية (desktop/store.js).
// خارج Electron (متصفح/تطوير) يعود إلى الذاكرة فقط.
type Bridge = { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> };
const bridge = (): Bridge | undefined => (globalThis as any).planner?.kv;
const mem = new Map<string, string>();

export async function kvGet(key: string): Promise<string | null> {
  const b = bridge();
  return b ? b.get(key) : mem.get(key) ?? null;
}
export async function kvSet(key: string, value: string): Promise<void> {
  const b = bridge();
  if (b) await b.set(key, value);
  else mem.set(key, value);
}
export async function kvRemove(key: string): Promise<void> {
  const b = bridge();
  if (b) await b.remove(key);
  else mem.delete(key);
}
