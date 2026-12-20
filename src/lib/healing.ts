/**
 * فترات الشفاء: بند في الخطة قد تتبعه فترة راحة (أيام/أسابيع/أشهر) قبل البند التالي.
 * عند إنجاز البند يُضبط dueOn للبند التالي = تاريخ الإنجاز + الفترة، فيظهر في «يحتاجون موعدًا» عند حلوله.
 */
import { addDays } from "@/lib/dates";
import type { PlanItem } from "@/types";

export type RestUnit = "d" | "w" | "m";
export type Rest = { n: number; unit: RestUnit };

export const REST_UNITS: { key: RestUnit; label: string }[] = [
  { key: "d", label: "أيام" },
  { key: "w", label: "أسابيع" },
  { key: "m", label: "أشهر" },
];

/** عدد الأيام (الشهر = 30 يومًا) */
export function restDays(r?: Rest): number {
  if (!r || !(r.n > 0)) return 0;
  return Math.round(r.n * (r.unit === "m" ? 30 : r.unit === "w" ? 7 : 1));
}

export function restLabel(r?: Rest): string {
  if (!r || !(r.n > 0)) return "";
  const u = r.unit === "m" ? (r.n === 1 ? "شهر" : r.n === 2 ? "شهران" : r.n <= 10 ? "أشهر" : "شهرًا") : r.unit === "w" ? (r.n === 1 ? "أسبوع" : r.n === 2 ? "أسبوعان" : r.n <= 10 ? "أسابيع" : "أسبوعًا") : r.n === 1 ? "يوم" : r.n === 2 ? "يومان" : r.n <= 10 ? "أيام" : "يومًا";
  return r.n === 1 || r.n === 2 ? u : `${r.n} ${u}`;
}

/** يحوّل نص الرقم إلى فترة؛ undefined إن كان فارغًا/صفرًا */
export function parseRest(text: string, unit: RestUnit): Rest | undefined {
  const n = Number(String(text).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(",", ".").trim());
  return n > 0 ? { n: Math.round(n * 10) / 10, unit } : undefined;
}

/** أقرب تاريخ للبند التالي بعد إنجاز البند في doneOn (null بلا فترة) */
export function nextAllowedDate(it: Pick<PlanItem, "rest">, doneOn: string): string | null {
  const d = restDays(it.rest);
  return d > 0 ? addDays(doneOn, d) : null;
}

/** أول بند غير منجز بعد البند itemId بترتيب الخطة */
export function nextOpenItem(items: PlanItem[], itemId: string): PlanItem | undefined {
  const i = items.findIndex((x) => x.id === itemId);
  return i < 0 ? undefined : items.slice(i + 1).find((x) => !x.done);
}

/** يطبّق فترة الشفاء بعد الإنجاز: يعيد نسخة جديدة من البنود (dueOn للبند التالي) */
export function applyRestOnDone(items: PlanItem[], itemId: string, doneOn: string): PlanItem[] {
  const it = items.find((x) => x.id === itemId);
  const at = it ? nextAllowedDate(it, doneOn) : null;
  const next = at ? nextOpenItem(items, itemId) : undefined;
  if (!at || !next) return items;
  // لا نُقدّم تاريخًا مستهدفًا أبعد وُضع يدويًا
  const due = next.dueOn && next.dueOn > at && !next.restFrom ? next.dueOn : at;
  return items.map((x) => (x.id === next.id ? { ...x, dueOn: due, restFrom: itemId } : x));
}

/** يلغي أثر الفترة عند التراجع عن إنجاز البند */
export function revertRestOnUndo(items: PlanItem[], itemId: string): PlanItem[] {
  if (!items.some((x) => x.restFrom === itemId)) return items;
  return items.map((x) => {
    if (x.restFrom !== itemId) return x;
    const { dueOn: _d, restFrom: _r, ...rest } = x;
    return rest as PlanItem;
  });
}
