/**
 * دفعة implant3 (البند 9: ج7): خطة مالية للزرعة بمراحل. دوال نقية بلا React ولا مخازن.
 * الخطة خطة علاج عادية (TreatmentPlan) عنوانها يبدأ بـ«خطة زرع» وبنودها «زرع - <مرحلة>» بحصة من السعر الكلي.
 * إنجاز مرحلة (إنهاء زيارتها) يجعل بندها «منجزًا» فتتحرر حصتها كمستحق على المريض تلقائيًا؛ والدفعات
 * تُوزَّع على المراحل بالترتيب بمنطق planFinance نفسه (لا نموذج مالي جديد ولا بيانات جديدة).
 */
import { implantStageOf } from "@/lib/dental/implantRecord";
import { itemNet, type PlanFin } from "@/lib/money/planFinance";
import type { Appointment, PlanItem, TreatmentPlan } from "@/types";

export const IMPLANT_PLAN_PREFIX = "خطة زرع";

/** مراحل الخطة المالية وحصة كل مرحلة من السعر الكلي (مجموعها 100) */
export const PLAN_STAGES: { stage: string; pct: number }[] = [
  { stage: "جراحة", pct: 40 },
  { stage: "كشف اندماج", pct: 10 },
  { stage: "طبعة", pct: 10 },
  { stage: "تركيب دعامة", pct: 15 },
  { stage: "تركيب تاج", pct: 25 },
];

export const implantPlanTitle = (tooth?: string): string => (tooth?.trim() ? `${IMPLANT_PLAN_PREFIX} — سن ${tooth.trim()}` : IMPLANT_PLAN_PREFIX);

/** يقسم المبلغ على النسب بأعداد صحيحة ويضع باقي التقريب في آخر مرحلة (المجموع = المبلغ تمامًا) */
export function splitByPct(total: number, pcts: number[]): number[] {
  const t = Math.max(0, Math.round(total));
  const out = pcts.map((p) => Math.round((t * p) / 100));
  const diff = t - out.reduce((a, b) => a + b, 0);
  if (out.length) out[out.length - 1] += diff;
  return out;
}

/** بنود الخطة (مرحلة لكل بند) لسعر كلي وسنّ اختياري */
export function implantPlanItems(total: number, tooth?: string): Omit<PlanItem, "id" | "done" | "sessionId">[] {
  const costs = splitByPct(total, PLAN_STAGES.map((s) => s.pct));
  const t = tooth?.trim();
  return PLAN_STAGES.map((s, i) => ({ procedure: `زرع - ${s.stage}`, cost: costs[i], ...(t ? { tooth: t, teeth: [t] } : {}) }));
}

/** مرحلة بند الخطة (من اسم إجرائه «زرع - <مرحلة>») أو undefined */
export function stageOfItem(it: Pick<PlanItem, "procedure">): string | undefined {
  const m = /^زرع - (.+)$/.exec(it.procedure.trim());
  return m && PLAN_STAGES.some((s) => s.stage === m[1]) ? m[1] : undefined;
}

/** خطة زرع مرحلية؟ (العنوان يبدأ بالبادئة وفيها بند مرحلة واحد على الأقل) */
export function isImplantPlan(plan: Pick<TreatmentPlan, "title" | "items">): boolean {
  return plan.title.startsWith(IMPLANT_PLAN_PREFIX) && plan.items.some((i) => !!stageOfItem(i));
}

export type StageRow = { id: string; stage: string; net: number; done: boolean; paid: number; status: "paid" | "partial" | "unpaid" };

/** صفوف المراحل مع حالة الإنجاز والدفع (من مالية الخطة) */
export function implantPlanRows(fin: PlanFin): StageRow[] {
  const rows: StageRow[] = [];
  for (const it of fin.plan.items) {
    const stage = stageOfItem(it);
    if (!stage) continue;
    const p = fin.items.get(it.id);
    rows.push({ id: it.id, stage, net: itemNet(it), done: it.done, paid: p?.paid ?? 0, status: p?.status ?? "unpaid" });
  }
  return rows;
}

/**
 * المستحق الآن: مجموع صافي المراحل المنجزة (وما سيُنجَز الآن في الزيارة: extraDoneIds) ناقص المدفوع للخطة.
 * المراحل التي لم تُنجَز بعد لا تدخل فيه (تتحرر حصتها عند إنهاء زيارتها). لا يقل عن صفر.
 */
export function releasedDue(fin: PlanFin, extraDoneIds: string[] = []): number {
  const extra = new Set(extraDoneIds);
  const released = fin.plan.items.filter((i) => i.done || extra.has(i.id)).reduce((a, i) => a + itemNet(i), 0);
  return Math.max(0, Math.round(released - fin.paid));
}

/** بند المرحلة المفتوح الذي يطابق موعد زرع (المرحلة، وسنّ الموعد إن حُدِّد) لخطط المريض؛ الأقدم خطة أولًا */
export function stageItemForAppt(plans: TreatmentPlan[], appt: Pick<Appointment, "patientId" | "procedure" | "teeth" | "extra" | "notes" | "status">): PlanItem | undefined {
  const stage = implantStageOf(appt as Appointment);
  if (!stage) return undefined;
  const teeth = appt.teeth ?? [];
  const mine = plans.filter((p) => p.patientId === appt.patientId && isImplantPlan(p)).sort((a, b) => a.createdAt - b.createdAt);
  for (const pl of mine) {
    for (const it of pl.items) {
      if (it.done || stageOfItem(it) !== stage) continue;
      const itTeeth = it.teeth?.length ? it.teeth : it.tooth ? [it.tooth] : [];
      if (teeth.length && itTeeth.length && !itTeeth.some((t) => teeth.includes(t))) continue;
      return it;
    }
  }
  return undefined;
}
