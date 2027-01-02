// اختبارات الإغلاق اليومي (B04)
import { dayClose } from "../../../src/lib/money/dayClose";

let n = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  n++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.error("✗", name, JSON.stringify(a), "≠", JSON.stringify(b)); }
};
const D = "2027-01-05";
const pay = (patientId: string, amount: number, date = D, extra = {}) => ({ id: `${patientId}${amount}${date}`, patientId, amount, date, createdAt: 1, ...extra }) as never;
const ses = (patientId: string, cost: number, date = D) => ({ id: `${patientId}s${cost}${date}`, patientId, cost, date, createdAt: 1 }) as never;
const ap = (patientId: string, status: string, date = D) => ({ id: `${patientId}a${status}`, patientId, status, date }) as never;

const d = dayClose(
  D,
  [pay("a", 100), pay("a", -30, D, { refund: true }), pay("b", 50), pay("c", 999, "2027-01-04")],
  [ses("a", 200), ses("b", 50), ses("c", 500, "2027-01-04")],
  [ap("a", "done"), ap("b", "done"), ap("d", "arrived"), ap("e", "scheduled"), ap("a", "done", "2027-01-04")],
);
eq("المقبوض بعد الاسترداد", d.collected, 120);
eq("عدد الحركات (الاسترداد ضمنها)", d.pays.length, 3);
eq("المستحق الجديد", d.charged, 250);
eq("حالات المواعيد", d.counts, { done: 2, arrived: 1, scheduled: 1 });
eq("الأرصدة", d.owing, [{ id: "a", bal: 130 }]);
eq("مجموع الأرصدة", d.owingTotal, 130);

const debt = dayClose(D, [], [ses("x", 40, "2026-12-01"), ses("y", 90, "2026-12-01")], [ap("x", "done"), ap("y", "arrived")]);
eq("ذمم قديمة لمن زار، الأكبر أولًا", debt.owing.map((o) => o.id), ["y", "x"]);
eq("يوم فارغ", dayClose("2030-01-01", [], [], []).collected, 0);
eq("استرداد فقط: مقبوض سالب", dayClose(D, [pay("a", -20, D, { refund: true })], [], []).collected, -20);

if (bad) { console.error(`${bad} من ${n} فشلت`); process.exit(1); }
console.log(`✓ الإغلاق اليومي: ${n} فحوص`);
