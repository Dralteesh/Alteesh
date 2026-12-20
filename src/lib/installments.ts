import { uid } from "@/lib/id";
import type { InstallPlan, InstallmentItem } from "@/types/extras";

/** يقسّم المبلغ إلى n دفعات شهرية؛ الأخيرة تأخذ فرق التقريب */
export function buildItems(total: number, n: number, firstDue: string): InstallmentItem[] {
  const each = Math.floor(total / n);
  const out: InstallmentItem[] = [];
  const d0 = new Date(firstDue + "T12:00:00");
  for (let i = 0; i < n; i++) {
    const d = new Date(d0.getFullYear(), d0.getMonth() + i, d0.getDate(), 12);
    // إن لم يوجد اليوم في الشهر (31 مثلًا) نأخذ آخر يوم فيه
    if (d.getDate() !== d0.getDate()) d.setDate(0);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ id: uid(), due: iso, amount: i === n - 1 ? total - each * (n - 1) : each });
  }
  return out;
}

/** أقساط الخطة غير المسدَّدة، والمتأخر منها (استحقاقه قبل اليوم) */
export function planRest(p: InstallPlan, today: string) {
  const rest = p.items.filter((i) => !i.paidOn);
  return { rest, late: rest.filter((i) => i.due < today) };
}

const sum = (xs: InstallmentItem[]) => xs.reduce((a, i) => a + i.amount, 0);

/** مجاميع الشاشة: المتأخر، المستحق خلال 7 أيام (لا يشمل المتأخر)، إجمالي المتبقي */
export function installTotals(plans: InstallPlan[], today: string, weekEnd: string) {
  let late = 0;
  let soon = 0;
  let rest = 0;
  for (const p of plans) {
    const r = planRest(p, today);
    late += sum(r.late);
    rest += sum(r.rest);
    soon += sum(r.rest.filter((i) => i.due >= today && i.due <= weekEnd));
  }
  return { late, soon, rest };
}

/** سداد قسط: يعيد الأقساط بعد وسم القسط مسدَّدًا وربطه بالدفعة (للتراجع) */
export function markPaid(items: InstallmentItem[], itemId: string, today: string, paymentId?: string): InstallmentItem[] {
  return items.map((i) => (i.id === itemId ? { ...i, paidOn: today, paymentId } : i));
}

/** التراجع عن سداد قسط */
export function markUnpaid(items: InstallmentItem[], itemId: string): InstallmentItem[] {
  return items.map((i) => (i.id === itemId ? { ...i, paidOn: undefined, paymentId: undefined } : i));
}
