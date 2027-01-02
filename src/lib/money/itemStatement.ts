/**
 * خطة الربط و2: كشف حساب لكل بند في الخطة: مُنجز / مُدفوع / متبقٍّ (دوال نقية).
 * يبني على توزيع `patientPlanFinance` (الدفعات تُوزَّع على البنود بالترتيب)، فلا حساب موازٍ يختلف عن شارات الدفع في الخطة.
 * الحالات: owed = منجز وعليه متبقٍّ • settled = منجز ومسدَّد • prepaid = لم يُنجَز لكن دُفع له • pending = لم يُنجَز ولم يُدفع.
 */
import type { PlanItem } from "@/types";
import type { Invoice } from "@/types/extras";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { itemNet, type PayStatus, type PlanFin } from "@/lib/money/planFinance";

export type StatementState = "owed" | "settled" | "prepaid" | "pending";

export type StatementRow = {
  id: string;
  label: string;
  done: boolean;
  net: number;
  paid: number;
  remaining: number;
  pay: PayStatus;
  state: StatementState;
  /** جلسته مفوتَرة (للبند المنجز فقط) */
  invoiced: boolean;
};

export type StatementTotals = {
  count: number;
  doneCount: number;
  net: number;
  doneNet: number;
  paid: number;
  remaining: number;
  /** المتبقي على البنود المنجزة فقط (ما يستحقه الطبيب عن عمل أُنجز) */
  owedForDone: number;
  /** المدفوع لبنود لم تُنجَز بعد */
  prepaid: number;
  /** منجز ولم يُفوتَر بعد */
  uninvoicedDone: number;
};

const label = (i: PlanItem): string => {
  const t = itemTeeth(i);
  return `${i.procedure}${t.length ? ` • سن ${t.join("،")}` : ""}`;
};

const stateOf = (done: boolean, paid: number, remaining: number): StatementState =>
  done ? (remaining > 0.5 ? "owed" : "settled") : paid > 0 ? "prepaid" : "pending";

export function planStatement(f: PlanFin, invoices: Pick<Invoice, "sessionIds">[]): { rows: StatementRow[]; totals: StatementTotals } {
  const billed = new Set(invoices.flatMap((i) => i.sessionIds));
  const rows: StatementRow[] = f.plan.items.map((it) => {
    const net = itemNet(it);
    const pay = f.items.get(it.id) ?? { paid: 0, status: "unpaid" as PayStatus };
    const paid = Math.min(net, pay.paid);
    const remaining = Math.max(0, net - paid);
    return { id: it.id, label: label(it), done: it.done, net, paid, remaining, pay: pay.status, state: stateOf(it.done, paid, remaining), invoiced: it.done && !!it.sessionId && billed.has(it.sessionId) };
  });
  const sum = (l: StatementRow[], k: "net" | "paid" | "remaining") => l.reduce((a, r) => a + r[k], 0);
  const done = rows.filter((r) => r.done);
  return {
    rows,
    totals: {
      count: rows.length,
      doneCount: done.length,
      net: sum(rows, "net"),
      doneNet: sum(done, "net"),
      paid: sum(rows, "paid"),
      remaining: sum(rows, "remaining"),
      owedForDone: sum(done, "remaining"),
      prepaid: sum(rows.filter((r) => !r.done), "paid"),
      uninvoicedDone: done.filter((r) => !r.invoiced).reduce((a, r) => a + r.net, 0),
    },
  };
}

export const STATE_LABEL: Record<StatementState, string> = { owed: "منجز • متبقٍّ", settled: "منجز • مسدَّد", prepaid: "مدفوع مقدمًا", pending: "لم يُنجَز" };
