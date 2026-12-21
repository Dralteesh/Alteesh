// المرحلة 5: موافقة المريض على الخطة. الصلاحية مشتقة من البنود، فأي تعديل يلغيها دون كتابة.
import type { PlanItem, TreatmentPlan } from "@/types";

const teethOf = (i: PlanItem) => (i.teeth?.length ? i.teeth : i.tooth ? [i.tooth] : []).join("،");
const netOf = (i: PlanItem) => i.cost - (i.discount ?? 0);

/** بصمة ما وافق عليه المريض: البنود وأسنانها وأسعارها (إنجاز البند لا يغيّرها) */
export const planKey = (items: PlanItem[]) =>
  JSON.stringify(items.map((i) => [i.id, i.procedure, teethOf(i), i.cost, i.discount ?? 0]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));

export function approvalState(plan: Pick<TreatmentPlan, "items" | "approval">): "none" | "valid" | "stale" {
  if (!plan.approval) return "none";
  return plan.approval.key === planKey(plan.items) ? "valid" : "stale";
}

export function approvalSnapshot(items: PlanItem[]) {
  return {
    key: planKey(items),
    items: items.map((i) => ({ procedure: i.procedure, teeth: teethOf(i), net: netOf(i) })),
    total: items.reduce((s, i) => s + netOf(i), 0),
  };
}

export function approvalText(title: string, signer: string, a: { items: { procedure: string; teeth: string; net: number }[]; total: number }, currency: string): string {
  return [
    `خطة العلاج: ${title}`,
    ...a.items.map((i) => `• ${i.procedure}${i.teeth ? ` (سن ${i.teeth})` : ""}: ${i.net} ${currency}`),
    `المجموع: ${a.total} ${currency}`,
    `أوافق على الخطة والأسعار المذكورة. ${signer}`,
  ].join("\n");
}
