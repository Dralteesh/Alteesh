// المرحلة 6: تقارير حسب الحالة والطبيب والعملة وحالة الدفعة. منطق نقي بلا React ولا مخازن.
import { matchesDoctor, type DoctorFilter } from "@/lib/patients/doctors";
import { OPENING_PROCEDURE } from "@/lib/money/finance";
import { itemNet } from "@/lib/money/planFinance";
import { planStatus, PLAN_STATUS_LABEL } from "@/lib/treatment/planStatus";
import type { Appointment, ClinicSession, Expense, Patient, Payment, PaymentStatus, PlanStatus, TreatmentPlan } from "@/types";

export type ReportData = {
  sessions: ClinicSession[];
  payments: Payment[];
  appointments: Appointment[];
  patients: Patient[];
  expenses: Expense[];
  plans: TreatmentPlan[];
};

/** دفعة «معلّقة» = سُجّلت (شيك/حوالة) ولم تُستلم فعليًا بعد. القديمة بلا حقل تُعدّ مستلمة */
export const paymentStatus = (p: Pick<Payment, "status">): PaymentStatus => (p.status === "pending" ? "pending" : "received");
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { received: "مستلمة", pending: "معلّقة" };

/**
 * يقصر البيانات على مرضى طبيب واحد. «all» يُرجع البيانات كما هي.
 * المصاريف العامة (بلا خطة) لا تخص طبيبًا بعينه فتُستبعد عند اختيار طبيب؛ مصاريف خططه تبقى.
 */
export function filterByDoctor<T extends Partial<ReportData>>(data: T, f: DoctorFilter): T {
  if (f === "all") return data;
  const ids = new Set((data.patients ?? []).filter((p) => matchesDoctor(p, f)).map((p) => p.id));
  const plans = (data.plans ?? []).filter((p) => ids.has(p.patientId));
  const planIds = new Set(plans.map((p) => p.id));
  const mine = <X extends { patientId: string }>(xs: X[] | undefined) => xs?.filter((x) => ids.has(x.patientId));
  return {
    ...data,
    patients: data.patients?.filter((p) => ids.has(p.id)),
    sessions: mine(data.sessions),
    payments: mine(data.payments),
    appointments: mine(data.appointments),
    plans,
    expenses: data.expenses?.filter((e) => !!e.planId && planIds.has(e.planId)),
  };
}

export type PlanStatusRow = { status: PlanStatus; label: string; count: number; total: number; done: number };
const ORDER: PlanStatus[] = ["draft", "approved", "active", "done", "cancelled"];

/** عدد الخطط وقيمتها (الصافي بعد الخصم) والمنجز منها لكل حالة، بالترتيب المعتاد (لا فلتر فترة: الحالة الحالية) */
export function planStatusReport(plans: Pick<TreatmentPlan, "status" | "items">[]): PlanStatusRow[] {
  const rows = new Map<PlanStatus, PlanStatusRow>(ORDER.map((s) => [s, { status: s, label: PLAN_STATUS_LABEL[s], count: 0, total: 0, done: 0 }]));
  for (const p of plans) {
    const r = rows.get(planStatus(p))!;
    r.count++;
    for (const it of p.items) {
      r.total += itemNet(it);
      if (it.done) r.done += itemNet(it);
    }
  }
  return ORDER.map((s) => rows.get(s)!);
}

export type CurrencyKey = "base" | "USD";
export type CurrencyRow = { cur: CurrencyKey; collected: number; refunds: number; pending: number; charged: number; expenses: number; net: number };

const empty = (cur: CurrencyKey): CurrencyRow => ({ cur, collected: 0, refunds: 0, pending: 0, charged: 0, expenses: 0, net: 0 });
/** المبلغ بعملته الأصلية: دولار إن سُجّل بالدولار (foreign) وإلا بعملة العيادة */
const split = (x: { amount: number; foreign?: { currency: string; amount: number } }): [CurrencyKey, number] =>
  x.foreign?.currency === "USD" ? ["USD", Math.sign(x.amount || 1) * Math.abs(x.foreign.amount)] : ["base", x.amount];

/**
 * ملخص مالي لكل عملة على حدة ضمن [from, to]: لا يُجمع الدولار مع عملة العيادة.
 * المقبوض = المستلمة فقط (صافٍ بعد الاستردادات)، والمعلّقة منفصلة. يُرجع سطر عملة العيادة دائمًا والدولار إن وُجدت حركة به.
 */
export function currencySummary(
  data: Pick<ReportData, "payments" | "sessions" | "expenses">,
  range: { from: string; to: string },
): CurrencyRow[] {
  const rows: Record<CurrencyKey, CurrencyRow> = { base: empty("base"), USD: empty("USD") };
  const inR = (d: string) => d >= range.from && d <= range.to;
  for (const p of data.payments) {
    if (!inR(p.date)) continue;
    const [c, v] = split(p);
    if (paymentStatus(p) === "pending") rows[c].pending += v;
    else {
      rows[c].collected += v;
      if (v < 0) rows[c].refunds += -v;
    }
  }
  for (const s of data.sessions) {
    if (!inR(s.date) || s.procedure === OPENING_PROCEDURE) continue;
    const [c, v] = split({ amount: s.cost, foreign: s.foreign });
    rows[c].charged += v;
  }
  for (const e of data.expenses) {
    if (!inR(e.date)) continue;
    const [c, v] = split(e);
    rows[c].expenses += v;
  }
  const out = [rows.base];
  const usdUsed = Object.values(rows.USD).some((v) => typeof v === "number" && v !== 0);
  if (usdUsed) out.push(rows.USD);
  for (const r of out) r.net = r.collected - r.expenses;
  return out;
}

/** دفعات معلّقة لم تُستلم بعد (الأقدم أولًا) لعرضها كتذكير */
export const pendingPayments = (payments: Payment[]): Payment[] => payments.filter((p) => paymentStatus(p) === "pending").sort((a, b) => (a.date < b.date ? -1 : 1));
