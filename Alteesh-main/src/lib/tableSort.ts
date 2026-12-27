// فرز الجداول على ويندوز (دفعة د2-ب). منطق نقي يُختبر في Node.
export type SortDir = "asc" | "desc";
export type SortState = { key: string; dir: SortDir } | null;
export type SortVal = string | number | null | undefined;

/** ضغطة على عنوان عمود: عمود جديد ← تصاعدي (أو firstDir)، ثم تنازلي، ثم يُلغى الفرز */
export function nextSort(cur: SortState, key: string, firstDir: SortDir = "asc"): SortState {
  if (!cur || cur.key !== key) return { key, dir: firstDir };
  const second: SortDir = firstDir === "asc" ? "desc" : "asc";
  return cur.dir === firstDir ? { key, dir: second } : null;
}

const isNil = (v: SortVal) => v === null || v === undefined || (typeof v === "number" && Number.isNaN(v)) || v === "";

/** مقارنة قيمتين غير فارغتين: الأرقام عدديًا، والنصوص بترتيب عربي يفهم الأرقام داخلها */
export function compareVals(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "ar", { numeric: true, sensitivity: "base" });
}

/** نسخة مرتبة (مستقرة). الفارغ يبقى في الآخر مهما كان الاتجاه. بلا حالة فرز تُرجع الترتيب الأصلي */
export function sortRows<T>(rows: T[], get: (r: T) => SortVal, st: SortState): T[] {
  if (!st) return rows.slice();
  const sign = st.dir === "asc" ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i, v: get(r) }))
    .sort((x, y) => {
      const nx = isNil(x.v);
      const ny = isNil(y.v);
      if (nx || ny) return nx && ny ? x.i - y.i : nx ? 1 : -1;
      return sign * compareVals(x.v as string | number, y.v as string | number) || x.i - y.i;
    })
    .map((x) => x.r);
}

export function ariaSort(st: SortState, key: string): "ascending" | "descending" | "none" {
  if (!st || st.key !== key) return "none";
  return st.dir === "asc" ? "ascending" : "descending";
}
