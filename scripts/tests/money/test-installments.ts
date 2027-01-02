// اختبارات حساب الأقساط (B03)
import { buildItems, installList, installSums } from "../../../src/lib/money/installments";
import { dueInstallmentForPlan } from "../../../src/lib/visit/visitLink";
import { dueOrthoInstallment } from "../../../src/lib/dental/orthoCare";
import type { InstallPlan } from "../../../src/types/extras";

let n = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => {
  n++;
  if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.error("✗", name, JSON.stringify(a), "≠", JSON.stringify(b)); }
};
const amounts = (t: number, k: number) => buildItems(t, k, "2027-01-10").map((i) => i.amount);
const dues = (k: number, first: string) => buildItems(k * 100, k, first).map((i) => i.due);

// توزيع المبلغ والقسط الأخير والتقريب
eq("قسمة تامة", amounts(300, 3), [100, 100, 100]);
eq("الأخير يأخذ الفرق", amounts(100, 3), [33, 33, 34]);
eq("دفعة واحدة", amounts(500, 1), [500]);
eq("مبالغ كبيرة", amounts(1_000_000, 7).reduce((a, b) => a + b, 0), 1_000_000);
for (let t = 1; t <= 500; t += 7)
  for (let k = 1; k <= 36; k++) eq(`المجموع ${t}/${k}`, amounts(t, k).reduce((a, b) => a + b, 0), t);
// سلوك حالي مثبَّت: مبلغ أصغر من عدد الدفعات يعطي أقساطًا صفرية
eq("مبلغ صغير", amounts(2, 3), [0, 0, 2]);
eq("معرفات فريدة", new Set(buildItems(360, 36, "2027-01-01").map((i) => i.id)).size, 36);

// التواريخ
eq("31 في الشهور القصيرة", dues(4, "2027-01-31"), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
eq("سنة كبيسة", dues(2, "2028-01-31"), ["2028-01-31", "2028-02-29"]);
eq("عبور السنة", dues(3, "2026-11-15"), ["2026-11-15", "2026-12-15", "2027-01-15"]);

// المتأخر والمستحق
const today = "2027-03-10";
const plan = (id: string, createdAt: number, rows: [string, number, boolean?][], extra: Partial<InstallPlan> = {}): InstallPlan => ({
  id, patientId: "p1", title: "تقسيط", createdAt,
  items: rows.map(([due, amount, paid], k) => ({ id: `${id}-${k}`, due, amount, paidOn: paid ? today : undefined })),
  ...extra,
} as InstallPlan);
const a = plan("a", 1, [["2027-03-10", 10], ["2027-03-17", 20], ["2027-03-18", 40]]);
const b = plan("b", 2, [["2027-01-01", 100, true], ["2027-03-09", 200], ["2027-04-01", 400]]);
const list = installList([a, b], today);
eq("الأكثر تأخرًا أولًا", list.map((x) => x.p.id), ["b", "a"]);
eq("المجاميع", installSums(list, today), { late: 200, rest: 670, soon: 30, lateCount: 1, soonCount: 2 });
eq("المسدَّد لا يُحسب", installSums(installList([plan("c", 1, [["2027-01-01", 5, true]])], today), today).rest, 0);
eq("تصفية بالمريض", installList([a, { ...b, patientId: "p2" }], today, "p2").map((x) => x.p.id), ["b"]);

// القسط المقترح عند إنهاء الزيارة
const t1 = { ...b, treatmentPlanId: "tp" };
eq("أقدم غير مسدَّد", dueInstallmentForPlan([t1], "p1", "tp", today)?.item.amount, 200);
eq("خطتان: لا تخمين", dueInstallmentForPlan([t1, { ...a, treatmentPlanId: "tp" }], "p1", "tp", today), undefined);
eq("تقويم: خطة وحيدة", dueOrthoInstallment([a], "p1", today)?.item.amount, 10);
eq("تقويم: خطتان بلا اسم", dueOrthoInstallment([a, b], "p1", today), undefined);

if (bad) { console.error(`${bad} من ${n} فشلت`); process.exit(1); }
console.log(`✓ الأقساط: ${n} فحصًا`);
