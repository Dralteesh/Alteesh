// ربط الدفعات بالخطط (دوال نقية، مغطاة بـ scripts/tests/money/test-link-payments.ts)
import type { Payment, TreatmentPlan } from "../../types";

/** الخطة المقترحة لدفعة: أحدث خطة أُنشئت قبل تاريخ الدفعة، وإلا أقدم خطة للمريض */
export function suggestPlan(pay: Payment, plans: TreatmentPlan[]): string | undefined {
  const mine = plans.filter((p) => p.patientId === pay.patientId).sort((a, b) => a.createdAt - b.createdAt);
  if (!mine.length) return undefined;
  const at = new Date(`${pay.date}T23:59:59`).getTime();
  const before = mine.filter((p) => p.createdAt <= at);
  return (before.length ? before[before.length - 1] : mine[0]).id;
}

/** دفعات بلا خطة (أو خطتها محذوفة) لمرضى لديهم خطط؛ الاسترداد مستثنى */
export function loosePayments(payments: Payment[], plans: TreatmentPlan[]): Payment[] {
  const planIds = new Set(plans.map((p) => p.id));
  return payments.filter((p) => !p.refund && (!p.planId || !planIds.has(p.planId)) && plans.some((x) => x.patientId === p.patientId));
}
