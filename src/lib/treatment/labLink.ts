/**
 * ربط طلب المخبر ببند الخطة (خطة الربط هـ1 وهـ2): دوال نقية بلا React ولا مخازن.
 * الطلب يحمل `planId` و`planItemId` (اختياريان) والسنّ، فإذا وصل العمل يُحجز التركيب لنفس البند والسنّ.
 * لا ربط قسري: الطلبات القديمة بلا حقول تعمل كما كانت، ويُلتقط بند مطابق بالسنّ عند الحاجة فقط.
 */
import { itemTeeth, openItems, type OpenItem } from "@/lib/treatment/clinicLink";
import { LAB_STATUS_LABEL, labAtLab } from "@/lib/treatment/labFlow";
import { procedureTypes } from "@/lib/patients/patientType";
import type { PlanItem, TreatmentPlan } from "@/types";
import type { LabOrder } from "@/types/extras";

/** أسنان نص حر («16» أو «16، 17») كقائمة FDI */
export function toothList(t: string | undefined): string[] {
  return itemTeeth({ tooth: t });
}

/** هل البند من الأعمال التي تمر بالمخبر (تاج/جسر/قشرة...)؟ */
export function needsLab(item: Pick<PlanItem, "procedure">): boolean {
  return procedureTypes(item.procedure).includes("crowns");
}

const shares = (a: string[], b: string[]) => a.some((x) => b.includes(x));

/**
 * بنود الخطة المفتوحة المرشّحة لطلب مخبر: أعمال المخبر فقط، وإن ذُكر سنّ فالمطابق له أو البند بلا أسنان.
 * المطابق بالسنّ أولًا.
 */
export function labPlanCandidates(plans: TreatmentPlan[], patientId: string, tooth?: string): OpenItem[] {
  const want = toothList(tooth);
  const pool = openItems(plans, patientId).filter((o) => needsLab(o.item));
  const rank = (o: OpenItem) => (want.length && shares(itemTeeth(o.item), want) ? 0 : 1);
  return pool.filter((o) => !want.length || !itemTeeth(o.item).length || shares(itemTeeth(o.item), want)).sort((a, b) => rank(a) - rank(b));
}

export type LabLink = { planId: string; planItemId: string };

/** ربط تلقائي حين يوجد مرشّح واحد فقط (وإلا يختار المستخدم أو يبقى بلا ربط) */
export function autoLabLink(plans: TreatmentPlan[], patientId: string, tooth?: string): LabLink | undefined {
  const c = labPlanCandidates(plans, patientId, tooth);
  return c.length === 1 ? { planId: c[0].plan.id, planItemId: c[0].item.id } : undefined;
}

/** السنّ الذي يُكتب في الطلب من البند المختار إن كان سنًّا واحدًا */
export function labToothOf(item: PlanItem): string | undefined {
  const t = itemTeeth(item);
  return t.length === 1 ? t[0] : undefined;
}

/**
 * البند الذي يخدمه الطلب: المربوط إن كان مفتوحًا، وإلا (طلب قديم أو بند أُنجز) بند تاج مفتوح وحيد بنفس السنّ.
 * الطلب بلا سنّ ولا ربط ← لا بند (لا تخمين).
 */
export function labPlanItem(order: Pick<LabOrder, "patientId" | "planItemId" | "tooth">, plans: TreatmentPlan[]): OpenItem | undefined {
  const open = openItems(plans, order.patientId);
  if (order.planItemId) {
    const hit = open.find((o) => o.item.id === order.planItemId);
    if (hit) return hit;
  }
  const want = toothList(order.tooth);
  if (!want.length) return undefined;
  const same = open.filter((o) => needsLab(o.item) && shares(itemTeeth(o.item), want));
  return same.length === 1 ? same[0] : undefined;
}

/** وسائط شاشة «حجز موعد» عند وصول العمل: السنّ وبند الخطة ليُربط الموعد به ويختفي من «يحتاجون موعدًا» */
export function labFitParams(order: Pick<LabOrder, "patientId" | "planItemId" | "tooth">, plans: TreatmentPlan[]): { teeth?: string; planItemIds?: string } {
  const hit = labPlanItem(order, plans);
  const teeth = order.tooth?.trim() ? toothList(order.tooth).join(",") || order.tooth.trim() : hit ? itemTeeth(hit.item).join(",") : "";
  return { ...(teeth ? { teeth } : null), ...(hit ? { planItemIds: hit.item.id } : null) };
}

/**
 * هـ3: حالة المخبر لبند خطة: أحدث طلب مربوط به بالمعرّف فقط (لا تخمين بالسنّ).
 * `late`: عند المخبر وتجاوز موعد التسليم. بلا طلب مربوط ← undefined (فلا شيء يُعرض).
 */
export function labStateOfItem(
  itemId: string,
  orders: Pick<LabOrder, "id" | "planItemId" | "status" | "dueOn" | "createdAt" | "work">[],
  today: string,
): { orderId: string; label: string; status: LabOrder["status"]; late: boolean } | undefined {
  const o = orders.filter((x) => x.planItemId === itemId).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!o) return undefined;
  return { orderId: o.id, label: LAB_STATUS_LABEL[o.status] ?? o.status, status: o.status, late: labAtLab(o.status) && !!o.dueOn && o.dueOn < today };
}
