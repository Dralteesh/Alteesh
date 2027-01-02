/**
 * خطة الربط د3: المواد المستهلكة للإجراء وخصمها من المخزون عند إنهاء الزيارة (دوال نقية).
 * الكمية في الكتالوج لكل وحدة عمل (سنّ واحد)؛ الزيارة بأسنان متعددة تضرب في عددها، وبلا أسنان تُحسب مرة.
 * الخصم لا يتجاوز الموجود (لا رصيد سالب)، والنقص يُعرض للطبيب ولا يمنع إنهاء الزيارة.
 */
import type { InventoryItem, ProcedureDef, ProcedureSupply } from "@/types";
import { matchProcedure } from "@/lib/treatment/procedures";

export const SUPPLY_NOTE_PREFIX = "زيارة: ";

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** كمية صالحة: رقم موجب منته، بخانتين عشريتين، وسقف معقول */
export const cleanQty = (q: unknown): number => {
  const n = typeof q === "number" ? q : Number(q);
  return Number.isFinite(n) && n > 0 ? Math.min(9999, r2(n)) : 0;
};

/** مواد إجراء من الكتالوج (الاسم الحر يُطابَق بالكلمات المفتاحية) */
export function suppliesOf(procedure: string | undefined, list: ProcedureDef[]): ProcedureSupply[] {
  return matchProcedure(procedure, list)?.supplies ?? [];
}

/** يضيف مادة (كمية 1) أو يزيلها إن كانت موجودة */
export function toggleSupply(cur: ProcedureSupply[] | undefined, itemId: string): ProcedureSupply[] {
  const list = cur ?? [];
  return list.some((s) => s.itemId === itemId) ? list.filter((s) => s.itemId !== itemId) : [...list, { itemId, qty: 1 }];
}

/** يضبط كمية مادة؛ كمية غير صالحة أو صفر ← تُزال */
export function setSupplyQty(cur: ProcedureSupply[] | undefined, itemId: string, qty: number): ProcedureSupply[] {
  const q = cleanQty(qty);
  const list = cur ?? [];
  if (!q) return list.filter((s) => s.itemId !== itemId);
  return list.map((s) => (s.itemId === itemId ? { ...s, qty: q } : s));
}

export type SupplyLine = { itemId: string; name: string; unit: string; qty: number; available: number; short: number };

/**
 * مواد زيارة: لكل مادة معرَّفة للإجراء (وما زالت موجودة ونشطة في المخزون) الكمية المطلوبة والمتاح والنقص.
 * مادة محذوفة أو معطَّلة تُتجاهل بصمت (لا ينكسر الكتالوج بحذف مادة).
 */
export function visitSupplies(i: { procedure: string | undefined; teethCount?: number; list: ProcedureDef[]; inventory: InventoryItem[] }): SupplyLine[] {
  const n = Math.max(1, i.teethCount ?? 0);
  const out: SupplyLine[] = [];
  for (const s of suppliesOf(i.procedure, i.list)) {
    const item = i.inventory.find((x) => x.id === s.itemId);
    const per = cleanQty(s.qty);
    if (!item || !item.active || !per) continue;
    const qty = r2(per * n);
    out.push({ itemId: item.id, name: item.name, unit: item.unit, qty, available: item.quantity, short: Math.max(0, r2(qty - item.quantity)) });
  }
  return out;
}

/** ما يُخصم فعلًا: الأقل من المطلوب والمتاح، ولا شيء لما نفد أو لم يُعلَّم */
export function supplyDeductions(lines: SupplyLine[], skip?: Set<string>): { itemId: string; qty: number }[] {
  const out: { itemId: string; qty: number }[] = [];
  for (const l of lines) {
    if (skip?.has(l.itemId)) continue;
    const qty = Math.min(l.qty, Math.max(0, l.available));
    if (qty > 0) out.push({ itemId: l.itemId, qty: r2(qty) });
  }
  return out;
}

/** سطر ملخّص: «كمبوزيت ×2 قطعة، قطن ×4» */
export const supplySummary = (lines: SupplyLine[]): string => lines.map((l) => `${l.name} ×${l.qty}`).join("، ");
