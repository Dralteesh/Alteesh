/**
 * اختبارات ربط الدفعات بالخطط (B3): npx --yes tsx scripts/test-link-payments.ts
 * الربط في التطبيق = updatePayment(id, { planId }) أي تغيير حقل planId فقط؛ نحاكيه هنا بدالة نقية.
 */
import { loosePayments, suggestPlan } from "../src/lib/linkPayments";
import { patientBalance } from "../src/lib/balances";
import { patientPlanFinance } from "../src/lib/planFinance";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const at = (iso: string) => new Date(`${iso}T12:00:00`).getTime();
const plan = (id: string, patientId: string, createdAt: number, cost = 1000) => ({ id, patientId, title: id, createdAt, items: [{ id: id + "-i", procedure: "x", cost, done: false }] }) as any;
const pay = (id: string, patientId: string, amount: number, date: string, extra: Record<string, unknown> = {}) => ({ id, patientId, date, amount, createdAt: 1, ...extra }) as any;
const link = (ps: any[], id: string, planId?: string) => ps.map((p) => (p.id === id ? { ...p, planId } : p));

// ── الاقتراح
{
  const plans = [plan("old", "A", at("2026-01-01")), plan("new", "A", at("2026-06-01")), plan("other", "B", at("2026-01-01"))];
  eq("أحدث خطة قبل تاريخ الدفعة", suggestPlan(pay("p", "A", 1, "2026-07-01"), plans), "new");
  eq("بين الخطتين: الأقدم", suggestPlan(pay("p", "A", 1, "2026-03-01"), plans), "old");
  eq("قبل كل الخطط: أقدم خطة", suggestPlan(pay("p", "A", 1, "2025-01-01"), plans), "old");
  eq("يوم إنشاء الخطة نفسه يُعدّ بعدها", suggestPlan(pay("p", "A", 1, "2026-06-01"), plans), "new");
  eq("لا خطط للمريض: لا اقتراح", suggestPlan(pay("p", "Z", 1, "2026-03-01"), plans), undefined);
  eq("لا يقترح خطة مريض آخر", suggestPlan(pay("p", "B", 1, "2026-03-01"), plans), "other");
}

// ── من هي «الدفعات السائبة»
{
  const plans = [plan("P1", "A", at("2026-01-01")), plan("P2", "B", at("2026-01-01"))];
  const payments = [
    pay("loose", "A", 100, "2026-02-01"), // بلا خطة
    pay("linked", "A", 100, "2026-02-02", { planId: "P1" }), // مربوطة
    pay("dangling", "A", 100, "2026-02-03", { planId: "GONE" }), // خطتها محذوفة
    pay("refund", "A", -50, "2026-02-04", { refund: true }), // استرداد لا يُربط
    pay("noplans", "Z", 100, "2026-02-05"), // مريض بلا خطط
  ];
  eq("السائبة: بلا خطة أو خطتها محذوفة، لمرضى لديهم خطط، بلا استرداد", loosePayments(payments, plans).map((p) => p.id), ["loose", "dangling"]);
  eq("لا خطط أصلًا: لا سائبة", loosePayments(payments, []), []);
}

// ── الربط وفكّه وإعادة الربط
{
  const plans = [plan("P1", "A", at("2026-01-01")), plan("P2", "A", at("2026-02-01"))];
  const sessions = [{ id: "s", patientId: "A", date: "2026-01-05", cost: 1000 }] as any[];
  const start = [pay("x", "A", 400, "2026-03-01"), pay("y", "A", 100, "2026-03-02", { planId: "P1" })];
  const before = JSON.stringify(start);

  const bal0 = patientBalance("A", sessions, start);
  const linked = link(start, "x", "P1");
  eq("الربط لا يعدّل المصفوفة الأصلية", JSON.stringify(start), before);
  eq("بعد الربط لا سائبة", loosePayments(linked, plans), []);
  eq("إجمالي المريض (المدفوع/الرصيد) لا يتغير بالربط", patientBalance("A", sessions, linked), bal0);
  eq("مدفوع الخطة بعد الربط = 500", patientPlanFinance(plans, linked, [], "A").plans.find((p) => p.plan.id === "P1")?.paid, 500);

  const unlinked = link(linked, "x", undefined);
  eq("فكّ الربط يعيدها سائبة", loosePayments(unlinked, plans).map((p) => p.id), ["x"]);
  eq("فكّ الربط لا يغيّر إجمالي المريض", patientBalance("A", sessions, unlinked), bal0);

  // ربط دفعة مربوطة مسبقًا بخطة أخرى: تنتقل ولا تتكرر
  const moved = link(start, "y", "P2");
  eq("نقل دفعة مربوطة إلى خطة أخرى", moved.filter((p) => p.planId === "P2").map((p) => p.id), ["y"]);
  eq("النقل لا يغيّر الإجمالي", patientBalance("A", sessions, moved), bal0);
  eq("عدد الدفعات ثابت بعد الربط والنقل", [linked.length, moved.length], [2, 2]);
  eq("الربط بالتطبيق الجماعي (طبّق المقترحات) يربط كل السائبة", loosePayments(start.map((p) => (loosePayments(start, plans).includes(p) ? { ...p, planId: suggestPlan(p, plans) } : p)), plans), []);
}

console.log(failed ? `\n${failed} فحص فشل` : "\nكل فحوص ربط الدفعات نجحت");
if (failed) process.exit(1);
