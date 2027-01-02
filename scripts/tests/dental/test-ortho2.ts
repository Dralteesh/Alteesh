/**
 * دفعة ortho2 (البند 11): ب3 عدّاد مدة العلاج • ب5 قسط التقويم عند إنهاء الزيارة.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-ortho2.ts
 */
import { readFileSync } from "node:fs";
import { addMonthsISO, dueOrthoInstallment, durationLine, isOrthoVisit, monthsBetween, orthoDuration, planMonths } from "../../../src/lib/dental/orthoCare";
import { planVisit, type VisitState } from "../../../src/lib/visit/visitPlan";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import type { InstallPlan, OrthoCase } from "../../../src/types/extras";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

// ───── التواريخ
eq("أشهر كاملة", [monthsBetween("2026-01-15", "2026-02-14"), monthsBetween("2026-01-15", "2026-02-15"), monthsBetween("2025-11-20", "2026-03-05")], [0, 1, 3]);
eq("إضافة أشهر مع قصّ نهاية الشهر", [addMonthsISO("2026-01-31", 1), addMonthsISO("2026-11-15", 3), addMonthsISO("2026-05-10", 18)], ["2026-02-28", "2027-02-15", "2027-11-10"]);
eq("مدة من نص الخطة", [planMonths("تقويم ثابت 18 شهر"), planMonths("٢٤ شهرًا"), planMonths("زيارة كل 4–6 أسابيع"), planMonths(undefined), planMonths("200 شهر")], [18, 24, undefined, undefined, undefined]);

// ───── ب3: العدّاد
const oc = (o: Partial<OrthoCase>): OrthoCase => ({ id: "o1", patientId: "p1", visits: [], createdAt: 1, ...o });
const d1 = orthoDuration({ oc: oc({ startDate: "2026-01-10", endDate: "2027-07-10" }), appts: [], patientId: "p1", today: "2026-09-20" })!;
eq("شهر 9 من 18 والمتوقع", [d1.month, d1.totalMonths, d1.expectedEnd, d1.late], [9, 18, "2027-07-10", false]);
eq("سطر العرض", durationLine(d1), "الشهر 9 من 18 • المتوقع للإزالة " + durationLine(d1).split("المتوقع للإزالة ")[1]);
const d2 = orthoDuration({ oc: oc({ startDate: "2026-01-10", plan: "ثابت 12 شهر" }), appts: [], patientId: "p1", today: "2026-03-10" })!;
eq("الانتهاء من الخطة عند غياب تاريخ الانتهاء", [d2.month, d2.totalMonths, d2.expectedEnd], [3, 12, "2027-01-10"]);
const d3 = orthoDuration({ oc: oc({ startDate: "2024-01-10", endDate: "2025-07-10" }), appts: [], patientId: "p1", today: "2026-01-10" })!;
eq("متأخر عن الإزالة المتوقعة", [d3.late, d3.lateDays > 150, d3.month], [true, true, 25]);
ok("سطر التأخر يذكر الأشهر", durationLine(d3).includes("تأخر") && durationLine(d3).includes("6 أشهر"));
const d4 = orthoDuration({ oc: oc({ visits: [{ id: "v", date: "2026-05-01", done: "تفعيل" }] }), appts: [], patientId: "p1", today: "2026-07-05" })!;
eq("البداية من أقدم زيارة وبلا متوقع", [d4.start, d4.month, d4.expectedEnd, d4.late], ["2026-05-01", 3, undefined, false]);
ok("سطر بلا متوقع", durationLine(d4).startsWith("الشهر 3 من العلاج"));
eq("لا بداية ← لا عدّاد", orthoDuration({ oc: undefined, appts: [], patientId: "p1", today: "2026-07-05" }), undefined);
eq("بداية في المستقبل ← لا عدّاد", orthoDuration({ oc: oc({ startDate: "2026-12-01" }), appts: [], patientId: "p1", today: "2026-07-05" }), undefined);

// ───── ب5: القسط
const plan = (id: string, title: string, items: [string, string, number, string?][], patientId = "p1", treatmentPlanId?: string): InstallPlan => ({
  id,
  patientId,
  title,
  treatmentPlanId,
  createdAt: 1,
  items: items.map(([iid, due, amount, paidOn]) => ({ id: iid, due, amount, paidOn })),
});
const ortho = plan("ip1", "تقسيط تقويم", [["a", "2026-10-01", 100, "2026-10-01"], ["b", "2026-12-01", 100], ["c", "2026-11-01", 100]]);
const due = dueOrthoInstallment([ortho], "p1", "2026-12-05")!;
eq("أقدم قسط غير مسدَّد وهو متأخر", [due.item.id, due.late], ["c", true]);
eq("غير متأخر", dueOrthoInstallment([plan("x", "تقويم", [["a", "2027-01-01", 50]])], "p1", "2026-12-05")!.late, false);
eq("تُفضَّل الخطة التي يذكر عنوانها التقويم", dueOrthoInstallment([plan("x", "زرع", [["a", "2026-12-01", 9]]), ortho], "p1", "2026-12-05")!.plan.id, "ip1");
eq("خطة وحيدة غير مسمّاة تُقبل", dueOrthoInstallment([plan("x", "تقسيط علاج", [["a", "2026-12-01", 9]])], "p1", "2026-12-05")!.plan.id, "x");
eq("خطتان غير مسمّاتين ← لا تخمين", dueOrthoInstallment([plan("x", "ع1", [["a", "2026-12-01", 9]]), plan("y", "ع2", [["b", "2026-12-01", 9]])], "p1", "2026-12-05"), undefined);
eq("قسط مريض آخر لا يظهر", dueOrthoInstallment([plan("x", "تقويم", [["a", "2026-12-01", 9]], "p2")], "p1", "2026-12-05"), undefined);
eq("كلها مسدَّدة", dueOrthoInstallment([plan("x", "تقويم", [["a", "2026-12-01", 9, "2026-12-01"]])], "p1", "2026-12-05"), undefined);
ok("زيارة تقويم تُعرف بالإجراء أو الإعدادات", isOrthoVisit({ procedure: "تقويم - تفعيل" }) && isOrthoVisit({ procedure: "مراجعة", extra: { ortho: {} } }) && !isOrthoVisit({ procedure: "حشوة" }));

// ───── ب5 في planVisit
const appt = (o: Record<string, unknown> = {}) => ({ id: "a1", patientId: "p1", date: "2026-12-05", startTime: "10:00", durationMin: 20, procedure: "تقويم - تفعيل", status: "scheduled", createdAt: 1, ...o }) as any;
const st = (over: Partial<VisitState> = {}): VisitState => ({ appointments: [appt()], plans: [], orthoCases: [], priceList: [], usdRate: 15000, installPlans: [plan("ip1", "تقسيط تقويم", [["b", "2026-12-01", 100], ["c", "2027-01-01", 100]], "p1", "tp9")], ...over });
const run = (s: VisitState, opt: Parameters<typeof planVisit>[2]) => planVisit(s, "a1", opt, () => "g", () => "2026-12-05")!;
const r1 = run(st(), { itemIds: [], installment: { planId: "ip1", itemId: "b" } });
eq("القسط يصير دفعة بملاحظته وخطته وموعده", r1.payment, { patientId: "p1", date: "2026-12-05", amount: 100, note: "قسط: تقسيط تقويم", planId: "tp9", apptId: "a1" });
eq("ويُعلَّم مسدَّدًا", r1.installment, { planId: "ip1", itemId: "b", paidOn: "2026-12-05" });
eq("نتيجة الزيارة تحمل المبلغ", r1.result.payment, 100);
const r2 = run(st(), { itemIds: [], payment: { amount: 70 }, installment: { planId: "ip1", itemId: "b" } });
eq("مبلغ يدوي يغلب القسط (لا ازدواج)", [r2.payment?.amount, r2.installment], [70, undefined]);
eq("قسط مسدَّد سابقًا يُتجاهل", run(st({ installPlans: [plan("ip1", "ت", [["b", "2026-12-01", 100, "2026-12-02"]])] }), { itemIds: [], installment: { planId: "ip1", itemId: "b" } }).payment, undefined);
eq("خطة مريض آخر تُتجاهل", run(st({ installPlans: [plan("ip1", "ت", [["b", "2026-12-01", 100]], "p2")] }), { itemIds: [], installment: { planId: "ip1", itemId: "b" } }).installment, undefined);
eq("معرّف مجهول يُتجاهل", run(st(), { itemIds: [], installment: { planId: "zz", itemId: "b" } }).payment, undefined);
eq("بلا installPlans في الحالة (توافق قديم)", run(st({ installPlans: undefined }), { itemIds: [], installment: { planId: "ip1", itemId: "b" } }).payment, undefined);
eq("زيارة منتهية سابقًا لا تكرّر القسط", planVisit(st({ appointments: [appt({ visitDone: true })] }), "a1", { itemIds: [], installment: { planId: "ip1", itemId: "b" } }, () => "g"), null);

// ───── التركيب (حراس نصية)
const flow = read("src/lib/visit/visitFlow.ts");
ok("visitFlow يمرّر الخطط ويعلّم القسط ويربط الدفعة", flow.includes("installPlans: ox.installPlans") && flow.includes("plan.installment") && flow.includes("updateInstallPlan") && flow.includes("paymentId"));
const sheet = read("src/components/clinic/visit/VisitSheet.tsx");
ok("ورقة الإنهاء تسأل عن القسط بصلاحية المدفوعات", sheet.includes("dueOrthoInstallment") && sheet.includes('can("clinic_payments", true)') && sheet.includes("installment: instOn"));
ok("ورقة الإنهاء: الـhooks قبل الخروج المبكر", sheet.indexOf("const [payInst") < sheet.indexOf("if (!appt || !patient)"));
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("اللوحة تعرض عدّاد المدة وتنبيه التأخر", panel.includes("orthoDuration(") && panel.includes("durationLine(dur)") && panel.includes("dur.late"));
const g = GUIDE_ITEMS.find((i) => i.id === "ortho-duration");
ok("بند دليل الميزات", !!g && g.since === 22 && g.steps.length >= 2);
ok("الاختبار مسجّل في npm test", read("package.json").includes("test-ortho2.ts"));

console.log(fail ? `\nفشل ${fail}` : "\nكل الفحوص نجحت");
process.exit(fail ? 1 : 0);
