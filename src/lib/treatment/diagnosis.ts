// سجل التشخيصات (مرحلة 2): منطق نقي بلا React ولا مخازن. الواجهة: app/clinic/diagnosis.tsx
import { DEFAULT_DIAGNOSES } from "@/constants/diagnosis";
import { findOpenFor, isPlanProcedure, itemsForTeeth, type OpenItem } from "@/lib/treatment/clinicLink";
import type { DiagnosisDef, DiagnosisRecord, PlanItem } from "@/types";
import type { PriceItem } from "@/types/extras";

/** null/undefined = الافتراضي. القائمة الفارغة تبقى فارغة (حذف آخر تشخيص لا يعيد الافتراضيات؛ الاستعادة بزرّها) */
export function diagnosisList(custom: DiagnosisDef[] | null | undefined): DiagnosisDef[] {
  return custom ?? DEFAULT_DIAGNOSES;
}

/** «أ، ب، ج» أو سطور ← خيارات نظيفة بلا تكرار */
export function parseOptions(text: string): string[] {
  return [...new Set(text.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean))];
}

type Input = { teeth: string[]; option?: string; note?: string; date: string; id: string };

/** يبني سجلًا صالحًا أو يعيد رسالة خطأ. بند السن يحتاج سنًّا؛ العام يتجاهل الأسنان؛ الخيار يجب أن يكون من خيارات البند */
export function makeRecord(def: DiagnosisDef, i: Input): { record: DiagnosisRecord } | { error: string } {
  const teeth = def.scope === "tooth" ? [...new Set(i.teeth)] : [];
  if (def.scope === "tooth" && !teeth.length) return { error: "حدّد سنًّا واحدًا على الأقل" };
  const option = i.option && def.options?.includes(i.option) ? i.option : undefined;
  return {
    record: {
      id: i.id,
      date: i.date,
      defId: def.id,
      name: def.name,
      ...(teeth.length ? { teeth } : {}),
      ...(option ? { option } : {}),
      ...(i.note?.trim() ? { note: i.note.trim() } : {}),
    },
  };
}

/** «تسوس (عميق) • 16، 17» */
export function recordLabel(r: DiagnosisRecord): string {
  return `${r.name}${r.option ? ` (${r.option})` : ""}${r.teeth?.length ? ` • ${r.teeth.join("، ")}` : ""}`;
}

/** الأحدث أولًا (التاريخ ثم ترتيب الإدخال) */
export function sortRecords(list: DiagnosisRecord[]): DiagnosisRecord[] {
  return list.map((r, n) => ({ r, n })).sort((a, b) => (a.r.date < b.r.date ? 1 : a.r.date > b.r.date ? -1 : b.n - a.n)).map((x) => x.r);
}

/**
 * بنود الخطة التي يولّدها تشخيص: بند لكل سن بالإجراء المقترح وسعره من قائمة الأسعار.
 * يتخطى ما له بند مفتوح مطابق (الإجراء والسن). إجراء الكشف/التنظيف لا ينشئ بندًا.
 */
export function planItemsFor(
  r: DiagnosisRecord,
  def: DiagnosisDef | undefined,
  priceList: PriceItem[],
  usdRate: number,
  opens: OpenItem[],
): { items: Omit<PlanItem, "id" | "done" | "sessionId">[]; skipped: number; reason?: "no-procedure" | "not-plan" } {
  const proc = def?.procedure?.trim();
  if (!proc) return { items: [], skipped: 0, reason: "no-procedure" };
  if (!isPlanProcedure(proc)) return { items: [], skipped: 0, reason: "not-plan" };
  const all = itemsForTeeth(proc, r.teeth ?? [], priceList, usdRate);
  const items = all.filter((it) => !findOpenFor(opens, proc, it.tooth));
  return { items, skipped: all.length - items.length };
}
