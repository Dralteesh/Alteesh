// حالة خطة العلاج (مرحلة 1). منطق نقي.
// المحفوظ يدويًا: مسودة / موافق عليها / ملغاة. «قيد التنفيذ» و«منتهية» تُشتقّان من البنود المنجزة،
// فلا تتعارض الحالة مع الواقع، والخطط القديمة (بلا حقل status) تعمل كما هي.
import type { PlanStatus, TreatmentPlan } from "@/types";

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  draft: "مسودة",
  approved: "موافق عليها",
  active: "قيد التنفيذ",
  done: "منتهية",
  cancelled: "ملغاة",
};

/** ما يختاره الطبيب يدويًا */
export const MANUAL_STATUSES: PlanStatus[] = ["draft", "approved", "cancelled"];

export function planStatus(plan: Pick<TreatmentPlan, "status" | "items">): PlanStatus {
  if (plan.status === "cancelled") return "cancelled";
  const total = plan.items.length;
  const done = plan.items.filter((i) => i.done).length;
  if (total > 0 && done === total) return "done";
  if (done > 0) return "active";
  return plan.status === "approved" ? "approved" : "draft";
}

export function planStatusCounts(plans: Pick<TreatmentPlan, "status" | "items">[]): Record<PlanStatus, number> {
  const out: Record<PlanStatus, number> = { draft: 0, approved: 0, active: 0, done: 0, cancelled: 0 };
  for (const p of plans) out[planStatus(p)]++;
  return out;
}
