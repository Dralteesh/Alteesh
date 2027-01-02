// حساب الأقساط (دوال نقية، مغطاة بـ scripts/tests/money/test-installments.ts)
import { addDays } from "../common/dates";
import { uid } from "../common/id";
import type { InstallPlan, InstallmentItem } from "../../types/extras";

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

/** خطط التقسيط مع غير المسدَّد والمتأخر، الأكثر تأخرًا أولًا ثم الأقدم */
export function installList(plans: InstallPlan[], today: string, patientId?: string) {
  return plans
    .filter((p) => !patientId || p.patientId === patientId)
    .map((p) => ({ p, rest: p.items.filter((i) => !i.paidOn), late: p.items.filter((i) => !i.paidOn && i.due < today) }))
    .sort((a, b) => b.late.length - a.late.length || a.p.createdAt - b.p.createdAt);
}

/** مجاميع المتأخر والمتبقي وما يستحق من اليوم حتى 7 أيام (دون المتأخر) */
export function installSums(list: ReturnType<typeof installList>, today: string) {
  const weekEnd = addDays(today, 7);
  const out = { late: 0, rest: 0, soon: 0, lateCount: 0, soonCount: 0 };
  for (const x of list) {
    for (const i of x.late) {
      out.late += i.amount;
      out.lateCount++;
    }
    for (const i of x.rest) {
      out.rest += i.amount;
      if (i.due >= today && i.due <= weekEnd) {
        out.soon += i.amount;
        out.soonCount++;
      }
    }
  }
  return out;
}
