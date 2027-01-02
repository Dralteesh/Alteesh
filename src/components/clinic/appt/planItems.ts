import { costFor } from "@/components/clinic/appt/ApptPlanSection";
import { findOpenFor, isPlanProcedure, itemTeeth, itemsForTeeth, openItems, priceForProcedure } from "@/lib/treatment/clinicLink";
import { todayISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";
import type { MoneyInput } from "@/components/ui/MoneyField";

type Args = {
  proc: string;
  patientId: string;
  teeth: string[];
  linked: string[];
  costs: Record<string, string>;
  /** معرّف الخطة المختارة أو "new" */
  planSel: string;
  isNew: boolean;
  done: boolean;
  changed: boolean;
  wizardNeeded: boolean;
  priceList: Parameters<typeof priceForProcedure>[1];
  usdRate: number;
};

/** بنود الخطة المرتبطة بالموعد: ما اختاره المستخدم + بند لكل سن لا بند مفتوحًا له (تُنشأ الخطة الجديدة فقط عند وجود بنود) */
export function resolvePlanItems({ proc, patientId, teeth, linked, costs, planSel, isNew, done, changed, wizardNeeded, priceList, usdRate }: Args) {
  const st = useClinic.getState();
  const ids = new Set(linked);
  const unit = priceForProcedure(proc, priceList, usdRate);
  const hasPlans = st.plans.some((p) => p.patientId === patientId);
  let target: string | undefined = planSel !== "new" ? planSel : undefined;
  if (!done && changed && isPlanProcedure(proc) && !wizardNeeded) {
    const fresh = openItems(st.plans, patientId);
    const toCreate: ReturnType<typeof itemsForTeeth> = [];
    for (const t of teeth) {
      const ex = findOpenFor(fresh, proc, t);
      if (ex) ids.add(ex.item.id);
      else if (!linked.some((id) => fresh.some((o) => o.item.id === id && itemTeeth(o.item).includes(t)))) toCreate.push(...itemsForTeeth(proc, [t], priceList, usdRate).map((it) => ({ ...it, cost: costFor(t, costs, unit) })));
    }
    if (!teeth.length && ids.size === 0 && isNew && !st.plans.some((p) => p.patientId === patientId) && !/كشف|استشار|مراجعة|متابعة|فحص/.test(proc)) {
      toCreate.push(...itemsForTeeth(proc, [], priceList, usdRate));
    }
    if (toCreate.length) {
      // «خطة جديدة» تُنشأ فقط عند وجود بنود تُضاف إليها (لا خطط فارغة)
      if (planSel === "new" && hasPlans) target = st.addPlan(patientId, "خطة علاج", []);
      for (const id of st.addPlanItems(patientId, toCreate, target)) ids.add(id);
    }
  }
  return { ids, target };
}

/** دفعة مقدّمة عند الحجز: تُربط بخطة العلاج التي ضُمّت إليها بنود الموعد */
export function addAdvancePayment({ adv, ids, target, patientId, apptId }: { adv: NonNullable<ReturnType<MoneyInput["result"]>>; ids: Set<string>; target: string | undefined; patientId: string; apptId: string }) {
  const first = [...ids][0];
  const planOfFirst = first ? useClinic.getState().plans.find((p) => p.items.some((i) => i.id === first))?.id : undefined;
  useClinic.getState().addPayment({
    patientId,
    date: todayISO(),
    amount: adv.amount,
    foreign: adv.foreign,
    note: "دفعة عند الحجز",
    planId: planOfFirst ?? target,
    apptId,
  });
}
