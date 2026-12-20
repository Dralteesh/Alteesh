/** مرحلة 6 (تقارير ومالية): npx --yes tsx scripts/test-phase6.ts */
import { currencySummary, filterByDoctor, paymentStatus, pendingPayments, planStatusReport } from "../src/lib/reportBreakdown";
import { buildReport } from "../src/lib/reports";
import { photosOfPayment } from "../src/lib/photoModel";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`}`);
};

const pat = (id: string, doctorId?: string) => ({ id, name: id, doctorId, createdAt: 0 }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const pay = (id: string, patientId: string, date: string, amount: number, extra: Record<string, unknown> = {}) => ({ id, patientId, date, amount, createdAt: 0, ...extra }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ses = (id: string, patientId: string, date: string, cost: number, extra: Record<string, unknown> = {}) => ({ id, patientId, date, cost, procedure: "حشوة", createdAt: 0, ...extra }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const exp = (id: string, date: string, amount: number, extra: Record<string, unknown> = {}) => ({ id, date, amount, category: "other", ...extra }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const item = (cost: number, done = false, discount?: number) => ({ id: String(Math.random()), procedure: "x", cost, discount, done }) as never;

const data = {
  patients: [pat("a", "d1"), pat("b", "d2"), pat("c")],
  sessions: [ses("s1", "a", "2026-12-05", 100), ses("s2", "b", "2026-12-06", 300)],
  payments: [pay("p1", "a", "2026-12-05", 60), pay("p2", "b", "2026-12-06", 200)],
  appointments: [],
  expenses: [exp("e1", "2026-12-07", 50), exp("e2", "2026-12-07", 30, { planId: "pl1" })],
  plans: [{ id: "pl1", patientId: "a", title: "t", items: [item(100, true)] }, { id: "pl2", patientId: "b", title: "u", items: [item(80)] }] as never[],
};

// ── الفلترة بالطبيب
eq("all يُرجع نفس الكائن", filterByDoctor(data, "all"), data);
const d1 = filterByDoctor(data, "d1");
eq("مرضى الطبيب فقط", d1.patients.map((p) => p.id), ["a"]);
eq("دفعاته وجلساته فقط", [d1.payments.map((p) => p.id), d1.sessions.map((s) => s.id)], [["p1"], ["s1"]]);
eq("المصاريف: خطط الطبيب فقط، والعامة تُستبعد", d1.expenses.map((e) => e.id), ["e2"]);
eq("بلا طبيب", filterByDoctor(data, "none").patients.map((p) => p.id), ["c"]);
eq("طبيب بلا مرضى = فارغ", filterByDoctor(data, "zz").payments, []);

// ── الخطط حسب الحالة
const rows = planStatusReport([
  { status: "approved", items: [item(100)] },
  { items: [item(50, true, 10), item(50)] },
  { status: "cancelled", items: [item(70)] },
  { items: [item(30, true)] },
  { items: [] },
] as never);
eq("ترتيب الحالات والعدد", rows.map((r) => [r.status, r.count]), [["draft", 1], ["approved", 1], ["active", 1], ["done", 1], ["cancelled", 1]]);
eq("قيمة النشطة صافية بعد الخصم والمنجز منها", [rows[2].total, rows[2].done], [90, 40]);
eq("الملغاة تحتفظ بقيمتها", rows[4].total, 70);

// ── كل عملة على حدة + المعلّقة
const range = { from: "2026-12-01", to: "2026-12-31" };
const mixed = {
  payments: [
    pay("1", "a", "2026-12-05", 14000, { foreign: { currency: "USD", amount: 1, rate: 14000 } }),
    pay("2", "a", "2026-12-06", 500),
    pay("3", "a", "2026-12-07", 300, { status: "pending" }),
    pay("4", "a", "2026-12-08", -100, { refund: true }),
    pay("5", "a", "2026-11-30", 999),
  ],
  sessions: [ses("s", "a", "2026-12-05", 28000, { foreign: { currency: "USD", amount: 2, rate: 14000 } }), ses("t", "a", "2026-12-05", 700), ses("o", "a", "2026-12-05", 9999, { procedure: "رصيد سابق" })],
  expenses: [exp("x", "2026-12-09", 200), exp("y", "2026-12-09", 14000, { foreign: { currency: "USD", amount: 1, rate: 14000 } })],
};
const cs = currencySummary(mixed, range);
eq("عملتان: الأساسية والدولار", cs.map((r) => r.cur), ["base", "USD"]);
eq("الأساسية: مقبوض صافٍ بعد الاسترداد", [cs[0].collected, cs[0].refunds, cs[0].pending], [400, 100, 300]);
eq("الأساسية: مستحق ومصاريف وصافٍ (بلا رصيد سابق)", [cs[0].charged, cs[0].expenses, cs[0].net], [700, 200, 200]);
eq("الدولار منفصل بأصله", [cs[1].collected, cs[1].charged, cs[1].expenses, cs[1].net], [1, 2, 1, 0]);
eq("بلا دولار = سطر واحد", currencySummary({ payments: [pay("1", "a", "2026-12-05", 5)], sessions: [], expenses: [] }, range).length, 1);

// ── حالة الدفعة
eq("القديمة مستلمة", paymentStatus({}), "received");
eq("المعلّقة", pendingPayments(mixed.payments).map((p) => p.id), ["3"]);
const rep = buildReport("month", { sessions: [], payments: mixed.payments, appointments: [], patients: [], expenses: [] }, new Date(2026, 11, 15));
eq("تقرير الفترة لا يحسب المعلّقة مقبوضًا", [rep.collected, rep.pending], [14400, 300]);

// ── صور الإيصال
const ph = (id: string, paymentId?: string, takenAt = "2026-12-01", createdAt = 0) => ({ id, paymentId, takenAt, createdAt }) as never;
eq("صور دفعة بعينها", photosOfPayment([ph("a", "p1"), ph("b", "p2"), ph("c", "p1", "2026-12-03"), ph("d")], "p1").map((p) => p.id), ["c", "a"]);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات المرحلة 6 نجحت");
