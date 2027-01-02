/**
 * اقتراح ربط المواعيد القادمة (القديمة) ببنود الخطة المفتوحة (دوال نقية، بلا React ولا مخازن).
 * لماذا؟ بنود الخطة تُخفى من «يحتاجون موعدًا» فقط إن ربطها موعد قادم عبر `planItemIds`
 * (انظر `scheduledItemIds`)، والمواعيد المحجوزة قبل ظهور الربط بلا `planItemIds`.
 * لا ربط تلقائي: هذه اقتراحات يؤكدها المستخدم.
 */
import { isPlanProcedure, itemTeeth, openItems, scheduledItemIds } from "@/lib/treatment/clinicLink";
import type { Appointment, PlanItem, TreatmentPlan } from "@/types";

export type LinkConfidence = "exact" | "likely";

export type LinkSuggestion = {
  appt: Appointment;
  /** البنود المقترح ربطها */
  items: PlanItem[];
  /** exact: نفس الإجراء ونفس السن. likely: بلا أسنان في الموعد، وبند واحد فقط بنفس الإجراء */
  confidence: LinkConfidence;
  /** أسنان الموعد التي لم يُوجد لها بند مطابق */
  missingTeeth: string[];
};

/** موعد قادم قابل للربط: مجدول أو وصل، لم تُنجَز زيارته، بلا بنود مربوطة، وإجراؤه يُنشئ بند خطة */
export function linkableAppt(a: Appointment, today: string): boolean {
  return (
    (a.status === "scheduled" || a.status === "arrived") &&
    a.date >= today &&
    !a.visitDone &&
    !(a.planItemIds && a.planItemIds.length) &&
    isPlanProcedure(a.procedure)
  );
}

export function suggestApptLinks(appts: Appointment[], plans: TreatmentPlan[], today: string): LinkSuggestion[] {
  // بنود مغطّاة بموعد قادم أصلًا، ثم كل ما نقترحه هنا (فلا يُقترح بند لموعدين)
  const claimed = scheduledItemIds(appts, today);
  const out: LinkSuggestion[] = [];
  const todo = appts
    .filter((a) => linkableAppt(a, today))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.createdAt - b.createdAt);

  for (const a of todo) {
    const pool = openItems(plans, a.patientId).filter((o) => !claimed.has(o.item.id) && o.item.procedure === a.procedure);
    if (!pool.length) continue;

    if (a.teeth?.length) {
      const picked: PlanItem[] = [];
      const missing: string[] = [];
      for (const t of a.teeth) {
        const hit = pool.find((o) => !picked.includes(o.item) && itemTeeth(o.item).includes(t));
        if (hit) picked.push(hit.item);
        else if (!pool.some((o) => picked.includes(o.item) && itemTeeth(o.item).includes(t))) missing.push(t);
      }
      if (!picked.length) continue;
      picked.forEach((it) => claimed.add(it.id));
      out.push({ appt: a, items: picked, confidence: "exact", missingTeeth: missing });
    } else if (pool.length === 1) {
      claimed.add(pool[0].item.id);
      out.push({ appt: a, items: [pool[0].item], confidence: "likely", missingTeeth: [] });
    }
  }
  return out;
}
