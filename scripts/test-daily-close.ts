/**
 * اختبارات الإغلاق اليومي (B2): npx --yes tsx scripts/test-daily-close.ts
 * ملاحظة: التطبيق بعملة واحدة (إعداد currency) ولا يوجد «فرق صندوق» ولا مصاريف في هذه الشاشة؛ الدفعة الأجنبية تُخزَّن بمبلغها الأساسي.
 */
import { dailyClose } from "../src/lib/dailyClose";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const D = "2026-12-20";
const pay = (id: string, patientId: string, amount: number, date = D, extra: Record<string, unknown> = {}) => ({ id, patientId, date, amount, createdAt: 1, ...extra }) as any;
const ses = (id: string, patientId: string, cost: number, date = D) => ({ id, patientId, date, cost }) as any;
const appt = (id: string, patientId: string, status: string, date = D) => ({ id, patientId, date, status }) as any;

const sessions = [ses("s1", "A", 500), ses("s2", "B", 300), ses("s0", "A", 200, "2026-12-01")];
const payments = [pay("p1", "A", 200), pay("p2", "B", 300), pay("p0", "A", 999, "2026-12-19")];
const appointments = [appt("a1", "A", "done"), appt("a2", "B", "arrived"), appt("a3", "C", "cancelled"), appt("a4", "C", "booked", "2026-12-21")];

const snapshot = JSON.stringify([appointments, sessions, payments]);
const d = dailyClose(D, appointments, sessions, payments);

eq("المقبوض = مجموع دفعات اليوم فقط", d.collected, 500);
eq("عدد دفعات اليوم", d.pays.map((p: any) => p.id), ["p1", "p2"]);
eq("المستحق الجديد = جلسات اليوم فقط", d.charged, 800);
eq("عدّاد المواعيد حسب الحالة (اليوم فقط)", d.counts, { done: 1, arrived: 1, cancelled: 1 });
// رصيد A: 500+200 - (200+999) = -499 (دائن)؛ B: 300-300 = 0 ← لا ذمم
eq("لا ذمم على من زاروا (أرصدتهم صفر أو دائنة)", d.owing, []);
eq("إجمالي الذمم صفر", d.owingTotal, 0);
eq("الإغلاق لا يعدّل البيانات الأصلية", JSON.stringify([appointments, sessions, payments]), snapshot);

// ذمم: مريض زار وبقي عليه رصيد
{
  const x = dailyClose(D, [], [ses("s1", "A", 500), ses("s2", "B", 300), ses("s3", "C", 100)], [pay("p1", "A", 100)]);
  eq("ذمم مرتّبة من الأكبر", x.owing, [{ id: "A", bal: 400 }, { id: "B", bal: 300 }, { id: "C", bal: 100 }].sort((a, b) => b.bal - a.bal));
  eq("إجمالي الذمم", x.owingTotal, 800);
}
// الرصيد يحسب كل الأيام لا اليوم وحده
{
  const x = dailyClose(D, [], [ses("old", "A", 1000, "2026-11-01"), ses("s1", "A", 100)], [pay("p1", "A", 100)]);
  eq("الرصيد يشمل الأيام السابقة", x.owing, [{ id: "A", bal: 1000 }]);
}
// مريض له موعد منتهٍ بلا جلسة يظهر في الذمم إن كان عليه رصيد من قبل
{
  const x = dailyClose(D, [appt("a1", "Z", "done")], [ses("old", "Z", 250, "2026-10-01")], []);
  eq("موعد منتهٍ + رصيد قديم = ذمة", x.owing, [{ id: "Z", bal: 250 }]);
}
// موعد ملغى أو محجوز لا يُعدّ زيارة
eq("الملغى والمحجوز لا يدخلون الذمم", dailyClose(D, [appt("a", "Q", "cancelled"), appt("b", "R", "booked")], [ses("old", "Q", 50, "2026-10-01"), ses("old2", "R", 60, "2026-10-01")], []).owing, []);

// يوم بلا حركة
{
  const x = dailyClose("2027-01-01", appointments, sessions, payments);
  eq("يوم بلا حركة: كل شيء صفر", [x.collected, x.charged, x.owingTotal, x.pays.length, x.sess.length, x.appts.length, x.counts, x.owing], [0, 0, 0, 0, 0, 0, {}, []]);
}
eq("بيانات فارغة تمامًا", (({ collected, charged, owing }) => ({ collected, charged, owing }))(dailyClose(D, [], [], [])), { collected: 0, charged: 0, owing: [] });

// استرداد: مبلغ سالب يُخصم من المقبوض
eq("الاسترداد يُخصم من المقبوض", dailyClose(D, [], [], [pay("p1", "A", 500), pay("r1", "A", -200, D, { refund: true })]).collected, 300);

// دفعة بعملة أجنبية: amount هو المبلغ الأساسي (دولار × سعر)، فلا ازدواج
eq("دفعة بالدولار تُحسب بمبلغها الأساسي", dailyClose(D, [], [], [pay("u", "A", 150_000, D, { foreign: { currency: "USD", amount: 100, rate: 1500 } }), pay("l", "B", 50_000)]).collected, 200_000);

// ── سلوك حالي موثَّق (انتبه): الدفعة المعلّقة تُحسب في «المقبوض» هنا،
// بينما تقارير الأرباح (profit.ts) تستبعدها. لو قرّر المالك استبعادها عدّل هذا الفحص مع دالة dailyClose.
eq("(سلوك حالي) الدفعة المعلّقة تدخل المقبوض في الإغلاق اليومي", dailyClose(D, [], [], [pay("p1", "A", 100), pay("p2", "A", 70, D, { status: "pending" })]).collected, 170);

console.log(failed ? `\n${failed} فحص فشل` : "\nكل فحوص الإغلاق اليومي نجحت");
if (failed) process.exit(1);
