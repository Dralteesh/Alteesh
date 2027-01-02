// ربط المال: أجرة المخبر ← المصاريف، ودفعة المريض ← أقساطه (دوال نقية)
import { uid } from "../common/id";
import type { Expense } from "../../types";
import type { InstallPlan, InstallmentItem, LabOrder } from "../../types/extras";

/** مصروف مخبر يبدو أنه سُجّل يدويًا لهذا الطلب: نفس المبلغ بعد الإرسال وغير مربوط بطلب آخر */
export function manualLabExpense(order: LabOrder, expenses: Expense[], orders: LabOrder[]): Expense | undefined {
  const linked = new Set(orders.map((o) => o.expenseId).filter(Boolean));
  return expenses.find((e) => e.category === "lab" && e.amount === order.cost && e.date >= order.sentOn && !linked.has(e.id));
}

/** خطة التقسيط صاحبة أقدم قسط غير مسدد للمريض */
export function dueInstallPlan(plans: InstallPlan[], patientId: string): { plan: InstallPlan; item: InstallmentItem } | undefined {
  return plans
    .filter((p) => p.patientId === patientId)
    .flatMap((plan) => plan.items.filter((i) => !i.paidOn).map((item) => ({ plan, item })))
    .sort((a, b) => a.item.due.localeCompare(b.item.due))[0];
}

/** يوزّع الدفعة على الأقساط من الأقدم؛ القسط المغطّى جزئيًا ينقسم إلى مسدد وباقٍ */
export function applyToInstallments(items: InstallmentItem[], amount: number, paidOn: string, paymentId: string): InstallmentItem[] {
  let left = amount;
  const out: InstallmentItem[] = [];
  for (const i of [...items].sort((a, b) => a.due.localeCompare(b.due))) {
    if (i.paidOn || left <= 0) out.push(i);
    else if (left >= i.amount) {
      left -= i.amount;
      out.push({ ...i, paidOn, paymentId });
    } else {
      out.push({ ...i, amount: left, paidOn, paymentId }, { id: uid(), due: i.due, amount: i.amount - left });
      left = 0;
    }
  }
  return out;
}

/** تراجع: كل الأقساط التي سدّدتها الدفعة نفسها تعود غير مسددة */
export function unpayInstallment(items: InstallmentItem[], item: InstallmentItem): InstallmentItem[] {
  return items.map((i) => (i.id === item.id || (item.paymentId && i.paymentId === item.paymentId) ? { ...i, paidOn: undefined, paymentId: undefined } : i));
}

/** معرّفات المرضى الذين لديهم قسط فات موعده ولم يُسدَّد */
export function lateInstallPatients(plans: InstallPlan[], today: string): Set<string> {
  return new Set(plans.filter((p) => p.items.some((i) => !i.paidOn && i.due < today)).map((p) => p.patientId));
}
