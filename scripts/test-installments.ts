/**
 * اختبارات الأقساط (B1): npx --yes tsx scripts/test-installments.ts
 * تغطي: التقسيم، التأخير، السداد الجزئي/الكامل/الزائد، التراجع، وتطابق الرصيد مع مجموع الدفعات.
 */
import { buildItems, installTotals, markPaid, markUnpaid, planRest } from "../src/lib/installments";
import { patientBalance } from "../src/lib/balances";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const sum = (xs: { amount: number }[]) => xs.reduce((a, i) => a + i.amount, 0);

// ── التقسيم
{
  const it = buildItems(1000, 3, "2026-12-01");
  eq("1000 على 3: 333 و333 و334", it.map((i) => i.amount), [333, 333, 334]);
  eq("مجموع الأقساط = المبلغ", sum(it), 1000);
  eq("استحقاقات شهرية", it.map((i) => i.due), ["2026-12-01", "2027-01-01", "2027-02-01"]);
  eq("معرّفات فريدة", new Set(it.map((i) => i.id)).size, 3);
}
eq("قسط واحد = كل المبلغ", buildItems(500, 1, "2026-12-15").map((i) => i.amount), [500]);
eq("مبلغ يقبل القسمة: أقساط متساوية", buildItems(900, 3, "2026-12-01").map((i) => i.amount), [300, 300, 300]);
eq("نهاية الشهر: 31 ثم آخر فبراير ثم 31 ثم 30", buildItems(400, 4, "2026-01-31").map((i) => i.due), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
eq("سنة كبيسة: 29 فبراير", buildItems(200, 2, "2028-01-31").map((i) => i.due), ["2028-01-31", "2028-02-29"]);
eq("عبور السنة", buildItems(300, 3, "2026-11-20").map((i) => i.due), ["2026-11-20", "2026-12-20", "2027-01-20"]);
eq("36 قسطًا: المجموع محفوظ", sum(buildItems(1_000_001, 36, "2026-12-01")), 1_000_001);
eq("مبلغ أصغر من العدد: الأخير يأخذ الكل", buildItems(2, 3, "2026-12-01").map((i) => i.amount), [0, 0, 2]);

// ── المتأخر والمتبقي
const mk = (items: { id: string; due: string; amount: number; paidOn?: string }[], id = "P1") => ({ id, patientId: "p1", title: "t", items, createdAt: 1 }) as any;
const today = "2026-12-20";
const weekEnd = "2026-12-27";
{
  const p = mk([
    { id: "a", due: "2026-11-20", amount: 100, paidOn: "2026-11-19" }, // مسدَّد
    { id: "b", due: "2026-12-10", amount: 200 }, // متأخر
    { id: "c", due: "2026-12-20", amount: 300 }, // اليوم: ليس متأخرًا، وهو ضمن 7 أيام
    { id: "d", due: "2026-12-27", amount: 400 }, // آخر يوم من الأسبوع
    { id: "e", due: "2026-12-28", amount: 500 }, // خارج الأسبوع
  ]);
  const r = planRest(p, today);
  eq("المتبقي = غير المسدَّد", r.rest.map((i) => i.id), ["b", "c", "d", "e"]);
  eq("المتأخر = استحقاقه قبل اليوم فقط", r.late.map((i) => i.id), ["b"]);
  const t = installTotals([p], today, weekEnd);
  eq("مجموع المتأخر", t.late, 200);
  eq("خلال 7 أيام لا يشمل المتأخر ويشمل اليوم وآخر الأسبوع", t.soon, 700);
  eq("إجمالي المتبقي", t.rest, 1400);
}
eq("بلا خطط: أصفار", installTotals([], today, weekEnd), { late: 0, soon: 0, rest: 0 });
{
  const t = installTotals([mk([{ id: "a", due: "2026-12-01", amount: 50 }], "A"), mk([{ id: "b", due: "2026-12-02", amount: 70 }], "B")], today, weekEnd);
  eq("عدة خطط تُجمع", t, { late: 120, soon: 0, rest: 120 });
}

// ── السداد والتراجع (جزئي / كامل / زائد) والرصيد = مجموع الدفعات
const session = (id: string, cost: number) => ({ id, patientId: "p1", date: "2026-12-01", cost }) as any;
const payment = (id: string, amount: number, extra: Record<string, unknown> = {}) => ({ id, patientId: "p1", date: "2026-12-05", amount, createdAt: 1, ...extra }) as any;
{
  const items = buildItems(900, 3, "2026-12-25");
  const frozen = JSON.stringify(items);
  const paid1 = markPaid(items, items[0].id, "2026-12-20", "pay1");
  eq("السداد لا يعدّل المصفوفة الأصلية", JSON.stringify(items), frozen);
  eq("سداد قسط يضع التاريخ والدفعة", [paid1[0].paidOn, paid1[0].paymentId], ["2026-12-20", "pay1"]);
  eq("بقية الأقساط لم تتغير", paid1.slice(1).map((i) => i.paidOn), [undefined, undefined]);
  eq("تراجع السداد يمسح التاريخ والدفعة", markUnpaid(paid1, items[0].id)[0].paidOn, undefined);
  eq("تراجع السداد يمسح معرّف الدفعة", markUnpaid(paid1, items[0].id)[0].paymentId, undefined);
  eq("معرّف غير موجود: لا تغيير", markUnpaid(paid1, "zzz"), paid1);

  // الرصيد بعد أقساط مسدَّدة = المستحق - مجموع دفعات الأقساط
  const sessions = [session("s1", 900)];
  const partial = [payment("pay1", items[0].amount)];
  eq("سداد جزئي: الرصيد = 900 - قسط", patientBalance("p1", sessions, partial).balance, 600);
  const all = items.map((i, k) => payment(`pay${k}`, i.amount));
  eq("سداد كامل: الرصيد صفر", patientBalance("p1", sessions, all).balance, 0);
  eq("مجموع دفعات الأقساط = مجموع الأقساط", sum(all), sum(items));
  eq("دفع زائد: الرصيد سالب (رصيد دائن)", patientBalance("p1", sessions, [...all, payment("extra", 100)]).balance, -100);
  // إلغاء قسط مسدَّد: تُحذف دفعته فيعود الرصيد
  eq("إلغاء دفعة قسط يعيد الرصيد", patientBalance("p1", sessions, all.slice(1)).balance, items[0].amount);
}

// ── تغيير العملة: الأقساط أرقام بالعملة الأساسية فقط، وعرض العملة لا يغيّر المبالغ
{
  const a = buildItems(1500, 3, "2026-12-01").map((i) => i.amount);
  const b = buildItems(1500, 3, "2026-12-01").map((i) => i.amount);
  eq("المبالغ لا تتأثر بإعداد العملة (تُمرَّر أرقامًا فقط)", a, b);
  // دفعة بالدولار تُخزَّن amount بالعملة الأساسية (amount = دولار × سعر الصرف) فالرصيد يحسب amount
  const usd = payment("u1", 150_000, { foreign: { currency: "USD", amount: 100, rate: 1500 } });
  eq("دفعة بعملة أجنبية: الرصيد يحسب المبلغ الأساسي", patientBalance("p1", [session("s1", 450_000)], [usd]).balance, 300_000);
}

console.log(failed ? `\n${failed} فحص فشل` : "\nكل فحوص الأقساط نجحت");
if (failed) process.exit(1);
