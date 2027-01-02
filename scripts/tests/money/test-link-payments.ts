// اختبارات ربط الدفعات بالخطط (B04)
import { loosePayments, suggestPlan } from "../../../src/lib/money/linkPayments";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import type { Payment, TreatmentPlan } from "../../../src/types";

let n = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  n++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.error("✗", name, JSON.stringify(a), "≠", JSON.stringify(b)); }
};
const at = (d: string) => new Date(`${d}T12:00:00`).getTime();
const plan = (id: string, date: string, cost: number, patientId = "p") => ({ id, patientId, title: id, createdAt: at(date), items: [{ id: `${id}-i`, procedure: "x", cost, done: false }] }) as unknown as TreatmentPlan;
const pay = (id: string, amount: number, extra: Partial<Payment> = {}) => ({ id, patientId: "p", amount, date: "2027-02-10", createdAt: 1, ...extra }) as Payment;

const plans = [plan("new", "2027-03-01", 100), plan("old", "2027-01-01", 100)];
eq("أحدث خطة قبل تاريخ الدفعة", suggestPlan(pay("1", 10), plans), "old");
eq("وإلا أقدم خطة", suggestPlan(pay("1", 10, { date: "2026-01-01" }), plans), "old");
eq("مريض بلا خطط", suggestPlan(pay("1", 10, { patientId: "z" }), plans), undefined);

const pays = [pay("free", 10), pay("gone", 10, { planId: "deleted" }), pay("linked", 10, { planId: "old" }), pay("ref", -5, { refund: true }), pay("other", 10, { patientId: "z" })];
eq("غير المربوطة", loosePayments(pays, plans).map((p) => p.id), ["free", "gone"]);
const after = pays.map((p) => (p.id === "free" ? { ...p, planId: "old" } : p));
eq("لا تكرار بعد الربط", loosePayments(after, plans).map((p) => p.id), ["gone"]);
eq("عكس الربط يعيدها", loosePayments(after.map((p) => ({ ...p, planId: p.id === "free" ? undefined : p.planId })), plans).map((p) => p.id), ["free", "gone"]);

const one = [plan("a", "2027-01-01", 100)];
const loose = patientPlanFinance(one, [pay("1", 150)], [], "p");
eq("دفعة عامة زائدة: المتبقي 0 والرصيد 50", [loose.plans[0].remaining, loose.credit], [0, 50]);
// الزائد على خطة يعود رصيدًا دائنًا أو يسدّد خطة أخرى
const linked = patientPlanFinance(one, [pay("1", 150, { planId: "a" })], [], "p");
eq("دفعة مربوطة زائدة", [linked.plans[0].paid, linked.plans[0].remaining, linked.credit], [100, 0, 50]);
const two = [plan("b", "2027-02-01", 80), plan("a", "2027-01-01", 100)];
const moved = patientPlanFinance(two, [pay("1", 150, { planId: "a" })], [], "p");
eq("الزائد يسدّد خطة أخرى", moved.plans.map((x) => [x.paid, x.remaining]), [[50, 30], [100, 0]]);
eq("لا رصيد بعد التوزيع", moved.credit, 0);
const back = patientPlanFinance(one, [pay("1", 150, { planId: "a" }), pay("r", -50, { refund: true })], [], "p");
eq("استرداد الزائد", [back.plans[0].paid, back.credit], [100, 0]);

if (bad) { console.error(`${bad} من ${n} فشلت`); process.exit(1); }
console.log(`✓ ربط الدفعات: ${n} فحوص`);
