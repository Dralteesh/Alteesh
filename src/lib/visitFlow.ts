/**
 * إنهاء الزيارة (مسار واحد يربط الموعد بالخطة والجلسات والدفعات وملف التقويم والمراحل التالية).
 * يقرأ المخازن مباشرة (getState) لأنه يُستدعى من أحداث الواجهة لا من render.
 */
import { itemTeeth } from "@/lib/clinicLink";
import { planVisit, type NextProposal, type VisitOptions, type VisitResult } from "@/lib/visitPlan";
import { nextStepAfter } from "@/lib/workflows";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";

export type { NextProposal, VisitOptions, VisitResult } from "@/lib/visitPlan";

/** اقتراحات المرحلة التالية لبنود الموعد المختارة (للعرض في ورقة الإنهاء) */
export function proposalsFor(itemIds: string[], doneOn: string): NextProposal[] {
  const plans = useClinic.getState().plans;
  const out: NextProposal[] = [];
  const seen = new Set<string>();
  for (const id of itemIds) {
    const item = plans.flatMap((p) => p.items).find((i) => i.id === id);
    if (!item) continue;
    const step = nextStepAfter(item, doneOn);
    if (!step) continue;
    const teeth = itemTeeth(item);
    const k = `${step.label}|${teeth.join(",")}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ fromItemId: id, step, teeth });
  }
  return out;
}

export function completeVisit(apptId: string, opt: VisitOptions): VisitResult {
  const clinic = useClinic.getState();
  const ox = useExtras.getState();
  const plan = planVisit(
    { appointments: clinic.appointments, plans: clinic.plans, orthoCases: ox.orthoCases, priceList: ox.priceList, usdRate: useSettings.getState().usdRate },
    apptId,
    opt,
  );
  if (!plan) return { completed: 0, payment: 0, nextAdded: 0 };

  // الترتيب كما كان: إنجاز البنود ← ملف التقويم ← جلسة النوع ← الدفعة ← المراحل التالية ← إغلاق الموعد
  for (const c of plan.complete) useClinic.getState().completePlanItem(c.planId, c.itemId, plan.date, c.note);
  if (plan.ortho) useExtras.getState().saveOrtho(plan.ortho.patientId, { visits: plan.ortho.visits });
  if (plan.session) useClinic.getState().addSession(plan.session);
  if (plan.payment) useClinic.getState().addPayment(plan.payment);
  if (plan.nextItems) useClinic.getState().addPlanItems(plan.nextItems.patientId, plan.nextItems.items);
  useClinic.getState().updateAppointment(apptId, plan.apptPatch);
  return plan.result;
}
