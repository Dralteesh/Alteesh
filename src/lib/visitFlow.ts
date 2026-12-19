/**
 * إنهاء الزيارة (مسار واحد يربط الموعد بالخطة والجلسات والدفعات وملف التقويم والمراحل التالية).
 * يقرأ المخازن مباشرة (getState) لأنه يُستدعى من أحداث الواجهة لا من render.
 */
import { isImplantPlan } from "@/lib/implantPlan";
import { itemTeeth } from "@/lib/clinicLink";
import { uid } from "@/lib/id";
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
    const owner = plans.find((p) => p.items.some((i) => i.id === id));
    const item = owner?.items.find((i) => i.id === id);
    if (!item) continue;
    // خطة الزرع المالية المرحلية (implant3) مراحلها كلها في الخطة أصلًا فلا تُقترح مراحل مكرّرة
    if (owner && isImplantPlan(owner)) continue;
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
    { appointments: clinic.appointments, plans: clinic.plans, orthoCases: ox.orthoCases, priceList: ox.priceList, usdRate: useSettings.getState().usdRate, installPlans: ox.installPlans },
    apptId,
    opt,
  );
  if (!plan) return { completed: 0, payment: 0, nextAdded: 0 };

  // أ2: معرّف الزيارة المحجوز عند «بدء الزيارة» (أو جديد إن أُنهيت بلا بدء) يصير معرّف أول جلسة تنشأ منها،
  // وكل جلسة تحمل `appointmentId`. فكل ما سُجّل أثناء الزيارة بهذا المعرّف يجد جلسته عند الإنهاء.
  const visitId = clinic.appointments.find((a) => a.id === apptId)?.sessionId ?? uid();
  // الترتيب كما كان: إنجاز البنود ← ملف التقويم ← جلسة النوع ← الدفعة ← المراحل التالية ← إغلاق الموعد
  plan.complete.forEach((c, n) =>
    useClinic.getState().completePlanItem(c.planId, c.itemId, plan.date, c.note, { appointmentId: apptId, ...(n === 0 ? { sessionId: visitId } : {}) }),
  );
  if (plan.ortho) useExtras.getState().saveOrtho(plan.ortho.patientId, { visits: plan.ortho.visits });
  if (plan.session) useClinic.getState().addSession({ ...plan.session, id: useClinic.getState().sessions.some((x) => x.id === visitId) ? undefined : visitId, appointmentId: apptId });
  const paymentsBefore = plan.installment ? new Set(useClinic.getState().payments.map((p) => p.id)) : undefined;
  if (plan.payment) useClinic.getState().addPayment({ ...plan.payment, sessionId: visitId });
  // ب5: علّم القسط مسدَّدًا وربطه بالدفعة الجديدة (لتراجع شاشة الأقساط يحذفها معه)
  if (plan.installment) {
    const inst = plan.installment;
    const paymentId = useClinic.getState().payments.find((p) => p.apptId === apptId && !paymentsBefore!.has(p.id))?.id;
    const ip = useExtras.getState().installPlans.find((p) => p.id === inst.planId);
    if (ip) useExtras.getState().updateInstallPlan(ip.id, { items: ip.items.map((i) => (i.id === inst.itemId ? { ...i, paidOn: inst.paidOn, paymentId } : i)) });
  }
  if (plan.nextItems) useClinic.getState().addPlanItems(plan.nextItems.patientId, plan.nextItems.items);
  useClinic.getState().updateAppointment(apptId, { ...plan.apptPatch, sessionId: visitId });
  return plan.result;
}
