import { buildDocCtx } from "@/lib/documents/docCtx";
import { todayISO } from "@/lib/common/dates";
import { sharePdf } from "@/lib/documents/pdf";
import { patientPlanFinance } from "@/lib/money/planFinance";
import { receiptHtml, type DocCtx } from "@/lib/documents/pdfHtml";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

/** يبني إيصال دفعة PDF ويشاركه (واتساب/حفظ). يقرأ المخازن مباشرة؛ يعيد رسالة خطأ أو null. */
export async function shareReceipt(paymentId: string): Promise<string | null> {
  const st = useClinic.getState();
  const payment = st.payments.find((p) => p.id === paymentId);
  if (!payment) return "الدفعة غير موجودة.";
  const patient = st.patients.find((p) => p.id === payment.patientId);
  if (!patient) return "المريض غير موجود.";
  const se = useSettings.getState();
  const ctx: DocCtx = buildDocCtx();
  const fin = patientPlanFinance(st.plans, st.payments, st.expenses, patient.id);
  const pf = payment.planId ? fin.plans.find((x) => x.plan.id === payment.planId) : undefined;
  const balance = patientBalance(patient.id, st.sessions, st.payments).balance;
  return sharePdf(receiptHtml(ctx, patient, { payment, planTitle: pf?.plan.title, balance, planRemaining: pf?.remaining }), `إيصال-${patient.name}-${payment.date}`);
}
