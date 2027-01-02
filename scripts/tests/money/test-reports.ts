/**
 * فحص التقارير (B6): npx --yes tsx scripts/tests/money/test-reports.ts
 * عيّنة ثابتة محسوبة يدويًا (الحساب في التعليقات)، ثم:
 *   • تطابق الأرقام بين buildReport وbuildProfit وcurrencySummary لنفس الشهر (كلها تعرضها شاشات العيادة).
 *   • التصفية بالطبيب، وبالعملة، وبحالة الدفعة (معلّقة/مستلمة).
 *   • التقريب في العملتين (عملة العيادة أعداد صحيحة، والدولار منزلتان عشريتان عند العرض).
 * «رصيد سابق» (OPENING_PROCEDURE) ذمة قديمة لا عمل منجز: تدخل الرصيد لا «المستحق» في أي تقرير.
 */
import { buildProfit } from "../../../src/lib/money/profit";
import { buildReport, periodRange, topDebtors } from "../../../src/lib/money/reports";
import { currencySummary, filterByDoctor } from "../../../src/lib/money/reportBreakdown";
import { fmtUsd, makeMoney, sumUsd, toBase } from "../../../src/lib/money/currency";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const near = (name: string, got: number, want: number) => {
  const ok = Math.abs(got - want) < 1e-9;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` → ${got} ≠ ${want}`}`);
};

const ts = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime();
const pat = (id: string, doctorId: string | undefined, createdAt: number) => ({ id, name: `مريض ${id}`, doctorId, createdAt }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ses = (id: string, patientId: string, date: string, procedure: string, cost: number, extra: Record<string, unknown> = {}) => ({ id, patientId, date, procedure, cost, notes: "", createdAt: 0, ...extra }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const pay = (id: string, patientId: string, date: string, amount: number, extra: Record<string, unknown> = {}) => ({ id, patientId, date, amount, createdAt: 0, ...extra }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const exp = (id: string, date: string, amount: number, category: string, extra: Record<string, unknown> = {}) => ({ id, date, amount, category, ...extra }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const apt = (id: string, patientId: string, date: string, status: string) => ({ id, patientId, date, status, startTime: "10:00", durationMin: 30, procedure: "كشف" }) as any; // eslint-disable-line @typescript-eslint/no-explicit-any

// الآن = الأحد 2026-12-20 (الأسبوع يبدأ السبت)
const NOW = new Date(2026, 11, 20);

// ───── (1) حدود الفترات
eq("اليوم", periodRange("today", NOW), { from: "2026-12-20", to: "2026-12-20" });
eq("الأسبوع (الأحد) = السبت 19 ← الجمعة 25", periodRange("week", NOW), { from: "2026-12-19", to: "2026-12-25" });
eq("الأسبوع في يوم السبت يبدأ به", periodRange("week", new Date(2026, 11, 19)), { from: "2026-12-19", to: "2026-12-25" });
eq("الأسبوع في يوم الجمعة ينتهي به", periodRange("week", new Date(2026, 11, 25)), { from: "2026-12-19", to: "2026-12-25" });
eq("أسبوع يعبر رأس السنة", periodRange("week", new Date(2027, 0, 1)), { from: "2026-12-26", to: "2027-01-01" });
eq("الشهر", periodRange("month", NOW), { from: "2026-12-01", to: "2026-12-31" });
eq("شباط الكبيس ينتهي 29", periodRange("month", new Date(2028, 1, 10)).to, "2028-02-29");
eq("شباط العادي ينتهي 28", periodRange("month", new Date(2027, 1, 10)).to, "2027-02-28");
eq("السنة", periodRange("year", NOW), { from: "2026-01-01", to: "2026-12-31" });

// ───── (2) العيّنة الثابتة (كلها بعملة العيادة)
const patients = [pat("p1", "d1", ts(2026, 12, 3)), pat("p2", "d1", ts(2026, 11, 30)), pat("p3", "d2", ts(2026, 12, 15))];
const sessions = [
  ses("s1", "p1", "2026-12-05", "حشوة", 100),
  ses("s2", "p1", "2026-12-10", "حشوة", 150),
  ses("s3", "p2", "2026-12-12", "قلع", 80),
  ses("s4", "p3", "2026-12-20", "تنظيف", 40),
  ses("s5", "p2", "2026-12-01", "رصيد سابق", 500), // ذمة قديمة: ليست عملًا منجزًا
  ses("s6", "p1", "2026-11-30", "حشوة", 999), // قبل الشهر
];
const payments = [
  pay("y1", "p1", "2026-12-05", 100, { planId: "pl1" }),
  pay("y2", "p1", "2026-12-10", 50),
  pay("y3", "p2", "2026-12-12", 80, { status: "pending" }), // معلّقة: لا تدخل المقبوض
  pay("y4", "p2", "2026-12-13", -30, { refund: true }), // استرداد
  pay("y5", "p3", "2026-12-20", 40),
  pay("y6", "p3", "2026-11-30", 70), // قبل الشهر
  pay("y7", "p1", "2027-01-01", 10), // بعد الشهر
];
const expenses = [
  exp("e1", "2026-12-02", 200, "rent"),
  exp("e2", "2026-12-08", 35, "materials", { planId: "pl1" }),
  exp("e3", "2026-12-08", 15, "materials"),
  exp("e4", "2026-11-30", 900, "rent"), // قبل الشهر
];
const appointments = [apt("a1", "p1", "2026-12-05", "done"), apt("a2", "p1", "2026-12-10", "done"), apt("a3", "p2", "2026-12-12", "no_show"), apt("a4", "p3", "2026-12-14", "cancelled"), apt("a5", "p3", "2026-12-20", "scheduled"), apt("a6", "p1", "2026-11-29", "done")];
const plans = [{ id: "pl1", patientId: "p1", title: "خطة حشوات", items: [] }] as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
const data = { sessions, payments, appointments, patients, expenses };
const all = { ...data, plans };

/*
 * حساب الشهر (ديسمبر 2026) يدويًا:
 *   المقبوض   = 100 + 50 − 30 + 40 = 160   (المعلّقة 80 خارجه، ودفعتا 11/30 و1/1 خارج الفترة)
 *   المعلّق   = 80            عدد الدفعات المقبوضة = 4
 *   المصاريف = 200 + 35 + 15 = 250          الصافي = 160 − 250 = −90
 *   المستحق  = 100 + 150 + 80 + 40 = 370   (رصيد سابق 500 وجلسة 11/30 خارجه)
 *   الجلسات  = 4       مرضى جدد = p1 وp3 = 2       الاسترداد = 30
 */
const m = buildReport("month", data, NOW);
eq("الشهر: المقبوض (بعد الاسترداد، بلا المعلّق)", m.collected, 160);
eq("الشهر: المعلّق منفصل", m.pending, 80);
eq("الشهر: عدد الدفعات المقبوضة", m.paymentsCount, 4);
eq("الشهر: المصاريف والصافي", [m.expenses, m.net], [250, -90]);
eq("الشهر: المصاريف حسب التصنيف مرتبة", m.expensesByCategory, [{ category: "rent", total: 200 }, { category: "materials", total: 50 }]);
eq("الشهر: المستحق لا يشمل «رصيد سابق»", m.charged, 370);
eq("الشهر: عدد الجلسات لا يشمل «رصيد سابق»", m.sessionsCount, 4);
eq("الشهر: حسب الإجراء مرتبًا بلا «رصيد سابق»", m.byProcedure, [{ name: "حشوة", count: 2, total: 250 }, { name: "قلع", count: 1, total: 80 }, { name: "تنظيف", count: 1, total: 40 }]);
eq("الشهر: المواعيد", m.appointments, { done: 2, no_show: 1, cancelled: 1, other: 1 });
eq("الشهر: المرضى الجدد", m.newPatients, 2);
const daily = Array(31).fill(0);
daily[4] = 100; // 5
daily[9] = 50; // 10
daily[12] = -30; // 13
daily[19] = 40; // 20
eq("الشهر: سلسلة الأيام (31 يومًا، الاسترداد سالب)", m.series.map((s) => s.value), daily);
eq("الشهر: مجموع السلسلة = المقبوض", m.series.reduce((a, s) => a + s.value, 0), m.collected);
eq("الشهر: تسميات الأيام 1..31", [m.series[0].label, m.series[30].label, m.series.length], ["1", "31", 31]);

const w = buildReport("week", data, NOW);
eq("الأسبوع (19–25): المقبوض والمستحق والجلسات", [w.collected, w.charged, w.sessionsCount, w.series.length], [40, 40, 1, 7]);
eq("الأسبوع: قيمة يوم 20 في الموضع الثاني", w.series.map((s) => s.value), [0, 40, 0, 0, 0, 0, 0]);
eq("الأسبوع: المرضى الجدد 0 (p3 سُجّل 12/15)", w.newPatients, 0);
const t = buildReport("today", data, NOW);
eq("اليوم: المقبوض والمستحق والمواعيد", [t.collected, t.charged, t.appointments.other, t.series.length], [40, 40, 1, 1]);

/*
 * السنة 2026: المقبوض = 160 (ديسمبر) + 70 (11/30) = 230 ← 1/1/2027 خارج السنة.
 *   المستحق = 370 + 999 = 1369 ← رصيد سابق خارج.  المصاريف = 250 + 900 = 1150.
 */
const y = buildReport("year", data, NOW);
eq("السنة: المقبوض والمستحق والمصاريف", [y.collected, y.charged, y.expenses], [230, 1369, 1150]);
eq("السنة: 12 عمودًا، نوفمبر 70 وديسمبر 160", [y.series.length, y.series[10].value, y.series[11].value], [12, 70, 160]);
eq("السنة: مجموع الأعمدة = المقبوض", y.series.reduce((a, s) => a + s.value, 0), y.collected);

// ───── (3) تطابق الوحدات الثلاث لنفس الشهر
{
  const prof = buildProfit("2026-12", all);
  const cur = currencySummary(all, periodRange("month", NOW));
  eq("عملة واحدة فقط (لا حركة بالدولار)", cur.map((r) => r.cur), ["base"]);
  eq("المقبوض: التقارير = الربح = الملخص بالعملة", [m.collected, prof.collected, cur[0].collected], [160, 160, 160]);
  eq("المستحق: التقارير = الربح = الملخص بالعملة", [m.charged, prof.charged, cur[0].charged], [370, 370, 370]);
  eq("المصاريف: التقارير = الربح = الملخص بالعملة", [m.expenses, prof.expenses, cur[0].expenses], [250, 250, 250]);
  eq("الصافي: التقارير = الربح = الملخص بالعملة", [m.net, prof.net, cur[0].net], [-90, -90, -90]);
  eq("المعلّق: التقارير = الملخص بالعملة", [m.pending, cur[0].pending], [80, 80]);
  eq("الاستردادات: الربح = الملخص بالعملة = 30", [prof.refunds, cur[0].refunds], [30, 30]);
  eq("حسب الإجراء: التقارير = الربح", m.byProcedure, prof.byProcedure);
  eq("ربح الخطة (مقبوض 100 − مصروف 35)", prof.byPlan, [{ patient: "مريض p1", title: "خطة حشوات", collected: 100, expenses: 35, profit: 65 }]);
}

// ───── (4) التصفية بالطبيب (d1: p1 وp2 • d2: p3)
{
  const d1 = buildReport("month", filterByDoctor(all, "d1"), NOW);
  /* d1: مقبوض 100+50−30 = 120 • معلّق 80 • مستحق 100+150+80 = 330 (بلا الرصيد السابق) • جلسات 3
   *     مصاريف خططه فقط = 35 (العامة تُستبعد) • صافي 85 • جدد p1 فقط = 1 • مواعيد: done 2 + no_show 1 */
  eq("طبيب 1: المقبوض والمعلّق", [d1.collected, d1.pending], [120, 80]);
  eq("طبيب 1: المستحق والجلسات", [d1.charged, d1.sessionsCount], [330, 3]);
  eq("طبيب 1: مصاريف خططه فقط والصافي", [d1.expenses, d1.net], [35, 85]);
  eq("طبيب 1: المرضى الجدد والمواعيد", [d1.newPatients, d1.appointments], [1, { done: 2, no_show: 1, cancelled: 0, other: 0 }]);
  const d2 = buildReport("month", filterByDoctor(all, "d2"), NOW);
  eq("طبيب 2: مقبوض 40 ومستحق 40 بلا مصاريف", [d2.collected, d2.charged, d2.expenses, d2.net], [40, 40, 0, 40]);
  eq("مجموع الطبيبين = كل العيادة (مقبوض ومستحق)", [d1.collected + d2.collected, d1.charged + d2.charged], [m.collected, m.charged]);
  const none = buildReport("month", filterByDoctor(all, "zz"), NOW);
  eq("طبيب بلا مرضى: كل شيء صفر", [none.collected, none.charged, none.expenses, none.sessionsCount, none.series.every((s) => s.value === 0)], [0, 0, 0, 0, true]);
}

// ───── (5) حالة الدفعة: المعلّقة لا تدخل المقبوض في أي تقرير
{
  const onlyPending = { ...data, payments: [pay("q1", "p1", "2026-12-05", 500, { status: "pending" })] };
  const r = buildReport("month", onlyPending, NOW);
  eq("كل الدفعات معلّقة: المقبوض 0 والمعلّق 500", [r.collected, r.pending, r.paymentsCount], [0, 500, 0]);
  eq("الربح يطابقها", buildProfit("2026-12", { ...all, payments: onlyPending.payments }).collected, 0);
  eq("الملخص بالعملة يطابقها", [currencySummary({ ...all, payments: onlyPending.payments }, periodRange("month", NOW))[0].collected, currencySummary({ ...all, payments: onlyPending.payments }, periodRange("month", NOW))[0].pending], [0, 500]);
  const received = { ...data, payments: [pay("q2", "p1", "2026-12-05", 500, { status: "received" }), pay("q3", "p1", "2026-12-05", 100)] };
  eq("«مستلمة» وبلا حقل = مقبوضة", buildReport("month", received, NOW).collected, 600);
}

// ───── (6) العملات والتقريب
{
  const RATE = 14000;
  eq("toBase: تقريب لأقرب عدد صحيح", [toBase(0.1, RATE), toBase(2.5, 3), toBase(33.333, 100), toBase(0.00004, RATE)], [1400, 8, 3333, 1]);
  eq("makeMoney بعملة العيادة: يقرّب لعدد صحيح", makeMoney("base", 1250.6, RATE), { amount: 1251, foreign: undefined });
  eq("makeMoney بالدولار: يحفظ الأصل والصرف", makeMoney("usd", 50.5, RATE), { amount: 707000, foreign: { currency: "USD", amount: 50.5, rate: RATE } });
  eq("makeMoney: سعر صرف غير صالح أو مبلغ ≤ 0 ← null", [makeMoney("usd", 10, 0), makeMoney("usd", 10, NaN), makeMoney("base", 0, 1), makeMoney("base", -5, 1), makeMoney("base", NaN, 1)], [null, null, null, null, null]);

  const usd = (id: string, d: number, v: number) => pay(id, "p1", d === 0 ? "2026-12-05" : "2026-12-06", toBase(v, RATE), { foreign: { currency: "USD", amount: v, rate: RATE } });
  const mixed = { ...data, payments: [usd("u1", 0, 50.5), usd("u2", 0, 0.1), usd("u3", 1, 0.2), pay("b1", "p1", "2026-12-07", 1000)], sessions: [], expenses: [] };
  const rm = buildReport("month", mixed, NOW);
  eq("المقبوض الكلي = مكافئ الدولار بعملة العيادة + المبالغ المحلية", rm.collected, 707000 + 1400 + 2800 + 1000);
  near("collectedUsd = مجموع الدولارات الأصلية", rm.collectedUsd, 50.8);
  eq("fmtUsd يخفي ضجيج الفاصلة العائمة (0.1+0.2)", [fmtUsd(0.1 + 0.2), fmtUsd(rm.collectedUsd)], ["$0.3", "$50.8"]);
  eq("fmtUsd: فواصل الآلاف ومنزلتان", [fmtUsd(1250.5), fmtUsd(1234567.891), fmtUsd(5), fmtUsd(0.005)], ["$1,250.5", "$1,234,567.89", "$5", "$0.01"]);
  eq("sumUsd: يتجاهل ما ليس دولارًا", sumUsd([{ foreign: { currency: "USD", amount: 10, rate: 1 } }, { foreign: { currency: "EUR", amount: 99, rate: 1 } } as any, {}]), 10); // eslint-disable-line @typescript-eslint/no-explicit-any

  const cs = currencySummary({ ...mixed, sessions: [], expenses: [] } as any, periodRange("month", NOW)); // eslint-disable-line @typescript-eslint/no-explicit-any
  eq("الملخص: صفّان (عملة العيادة ثم الدولار)", cs.map((r) => r.cur), ["base", "USD"]);
  eq("الملخص: الدولار لا يُجمع مع عملة العيادة", cs[0].collected, 1000);
  near("الملخص: الدولار بأصله", cs[1].collected, 50.8);
  const usdExp = { ...mixed, expenses: [exp("x1", "2026-12-09", 28000, "other", { foreign: { currency: "USD", amount: 2, rate: RATE } }), exp("x2", "2026-12-09", 300, "other")] };
  const cs2 = currencySummary(usdExp as any, periodRange("month", NOW)); // eslint-disable-line @typescript-eslint/no-explicit-any
  near("مصروف بالدولار يُخصم من صافي الدولار وحده", cs2[1].net, 50.8 - 2);
  eq("ومصروف العملة المحلية من صافيها وحدها", cs2[0].net, 1000 - 300);
}

// ───── (7) أكبر الذمم
{
  const ps = ["a", "b", "c", "d", "e"].map((id) => pat(id, undefined, 0));
  const ss = [ses("1", "a", "2026-01-01", "حشوة", 300), ses("2", "b", "2026-01-01", "حشوة", 100), ses("3", "c", "2026-01-01", "حشوة", 50), ses("4", "d", "2026-01-01", "حشوة", 500), ses("5", "e", "2026-01-01", "رصيد سابق", 700)];
  const pp = [pay("1", "a", "2026-01-02", 100), pay("2", "b", "2026-01-02", 100), pay("3", "c", "2026-01-02", 80)];
  const top = topDebtors(ps, ss, pp);
  eq("الذمم: الرصيد المستحق فقط مرتبًا (الرصيد السابق يُحسب ذمة)", top.map((x) => [x.patient.id, x.balance]), [["e", 700], ["d", 500], ["a", 200]]);
  eq("الذمم: من سدّد أو له رصيد دائن لا يظهر", top.some((x) => x.patient.id === "b" || x.patient.id === "c"), false);
  eq("الذمم: الحد الأقصى", topDebtors(ps, ss, pp, 1).map((x) => x.patient.id), ["e"]);
}

if (failed) {
  console.log(`\n${failed} فحص فشل`);
  process.exit(1);
}
console.log("\nكل فحوص التقارير نجحت");
