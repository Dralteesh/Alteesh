/**
 * خطة الربط و1: فاتورة تُبنى من بنود الخطة المنجزة (دوال نقية).
 * جلسة البند المنجز تحمل صافيه (التكلفة − الخصم). الفاتورة تعرض السعر قبل الخصم وتجمع خصم البنود في «الحسم»،
 * فيبقى الصافي = مجموع صافي الجلسات دائمًا (حتى لو عُدّلت تكلفة الجلسة يدويًا).
 * كل جلسة تُفوتَر مرة واحدة (`Invoice.sessionIds`).
 */
import type { ClinicSession, PlanItem, TreatmentPlan } from "@/types";
import type { Invoice, InvoiceLine } from "@/types/extras";
import { fmtDateShort } from "@/lib/common/dates";

/** الجلسات المفوتَرة سابقًا */
export const billedSessionIds = (invoices: Pick<Invoice, "sessionIds">[]): Set<string> => new Set(invoices.flatMap((i) => i.sessionIds));

/** بند الخطة الذي أنتج هذه الجلسة (بالمعرّف فقط، لا تخمين) */
export function itemOfSession(plans: TreatmentPlan[], sessionId: string): { plan: TreatmentPlan; item: PlanItem } | undefined {
  for (const plan of plans) {
    const item = plan.items.find((i) => i.done && i.sessionId === sessionId);
    if (item) return { plan, item };
  }
  return undefined;
}

/** جلسات بنود خطة منجزة وغير مفوتَرة وما زالت موجودة (لزر «فاتورة» في الخطة) */
export function preselectFromPlan(plan: TreatmentPlan, sessions: Pick<ClinicSession, "id">[], billed: Set<string>): string[] {
  return plan.items.filter((i) => i.done && !!i.sessionId && !billed.has(i.sessionId) && sessions.some((s) => s.id === i.sessionId)).map((i) => i.sessionId as string);
}

/** جلسات زيارة (معرّفاتها) غير المفوتَرة وتخص المريض (لزر «فاتورة الزيارة») */
export function preselectFromVisit(sessionIds: string[], sessions: Pick<ClinicSession, "id" | "patientId">[], patientId: string, billed: Set<string>): string[] {
  return sessionIds.filter((id) => !billed.has(id) && sessions.some((s) => s.id === id && s.patientId === patientId));
}

export type InvoiceDraft = { lines: InvoiceLine[]; itemDiscount: number; discountNotes: string[] };

/** سطور الفاتورة من الجلسات المختارة، مع خصم البنود المربوطة بها */
export function invoiceDraft(picked: ClinicSession[], plans: TreatmentPlan[]): InvoiceDraft {
  let itemDiscount = 0;
  const notes: string[] = [];
  const lines = picked.map((s) => {
    const hit = itemOfSession(plans, s.id);
    const d = Math.max(0, hit?.item.discount ?? 0);
    if (d > 0) {
      itemDiscount += d;
      if (hit?.item.discountNote && !notes.includes(hit.item.discountNote)) notes.push(hit.item.discountNote);
    }
    return { id: s.id, desc: `${s.procedure}${s.tooth ? ` (سن ${s.tooth})` : ""} — ${fmtDateShort(s.date)}`, qty: 1, price: s.cost + d };
  });
  return { lines, itemDiscount, discountNotes: notes };
}
