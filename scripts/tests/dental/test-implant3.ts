/**
 * دفعة implant3 (البند 9: ج7): الخطة المالية للزرعة بمراحل.
 * تشغيل: npx --yes tsx scripts/tests/dental/test-implant3.ts
 */
import { readFileSync } from "node:fs";
import { PLAN_STAGES, implantPlanItems, implantPlanRows, implantPlanTitle, isImplantPlan, releasedDue, splitByPct, stageItemForAppt, stageOfItem } from "../../../src/lib/dental/implantPlan";
import { patientPlanFinance } from "../../../src/lib/money/planFinance";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import type { Appointment, Payment, PlanItem, TreatmentPlan } from "../../../src/types";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");

let n = 0;
const mkPlan = (total: number, tooth?: string, createdAt = 1): TreatmentPlan => ({
  id: `pl${++n}`,
  patientId: "p1",
  title: implantPlanTitle(tooth),
  createdAt,
  items: implantPlanItems(total, tooth).map((i) => ({ ...i, id: `it${++n}`, done: false }) as PlanItem),
});
const pay = (amount: number, planId?: string): Payment => ({ id: `pay${++n}`, patientId: "p1", date: "2026-02-01", amount, planId, createdAt: n }) as Payment;
const ap = (o: Partial<Appointment> & { procedure: string }): Appointment =>
  ({ id: `a${++n}`, patientId: "p1", date: "2026-02-01", startTime: "10:00", durationMin: 45, status: "scheduled", createdAt: 0, ...o }) as Appointment;

// ───── التقسيم
eq("النسب مجموعها 100", PLAN_STAGES.reduce((a, s) => a + s.pct, 0), 100);
eq("تقسيم 1000", splitByPct(1000, PLAN_STAGES.map((s) => s.pct)), [400, 100, 100, 150, 250]);
const odd = splitByPct(1001, PLAN_STAGES.map((s) => s.pct));
eq("باقي التقريب في آخر مرحلة والمجموع تامّ", odd.reduce((a, b) => a + b, 0), 1001);
eq("مبلغ سالب أو صفر ← أصفار", splitByPct(-5, [50, 50]), [0, 0]);
const items = implantPlanItems(1000, "36");
eq("بنود المراحل بأسمائها وسنّها", items.map((i) => [i.procedure, i.cost, i.tooth]), [["زرع - جراحة", 400, "36"], ["زرع - كشف اندماج", 100, "36"], ["زرع - طبعة", 100, "36"], ["زرع - تركيب دعامة", 150, "36"], ["زرع - تركيب تاج", 250, "36"]]);
eq("عنوان الخطة", [implantPlanTitle("36"), implantPlanTitle()], ["خطة زرع — سن 36", "خطة زرع"]);
eq("مرحلة البند", [stageOfItem({ procedure: "زرع - طبعة" }), stageOfItem({ procedure: "زرع - غير معروفة" }), stageOfItem({ procedure: "حشو" })], ["طبعة", undefined, undefined]);
ok("خطة زرع مرحلية تُعرف بالعنوان والبنود", isImplantPlan(mkPlan(1000)) && !isImplantPlan({ title: "خطة علاج", items: mkPlan(1000).items }) && !isImplantPlan({ title: "خطة زرع", items: [] }));

// ───── المستحق المتحرر عند إنجاز المراحل
const plan = mkPlan(1000, "36");
const fin0 = patientPlanFinance([plan], [], [], "p1").plans[0];
eq("لا مستحق قبل إنجاز شيء", releasedDue(fin0), 0);
eq("مرحلة الجراحة في الزيارة الحالية تحرّر 400", releasedDue(fin0, [plan.items[0].id]), 400);
const planDone: TreatmentPlan = { ...plan, items: plan.items.map((i, k) => (k < 2 ? { ...i, done: true } : i)) };
const fin1 = patientPlanFinance([planDone], [pay(150, plan.id)], [], "p1").plans[0];
eq("جراحة وكشف منجزتان (500) ومدفوع 150 ← مستحق 350", releasedDue(fin1), 350);
eq("إضافة مرحلة الطبعة الآن (+100)", releasedDue(fin1, [plan.items[2].id]), 450);
const fin2 = patientPlanFinance([planDone], [pay(900, plan.id)], [], "p1").plans[0];
eq("دفع أكثر من المنجز ← صفر لا سالب", releasedDue(fin2), 0);
const rows = implantPlanRows(fin1);
eq("صفوف المراحل: الحالة والإنجاز", rows.map((r) => [r.stage, r.done, r.status, r.paid]), [["جراحة", true, "partial", 150], ["كشف اندماج", true, "unpaid", 0], ["طبعة", false, "unpaid", 0], ["تركيب دعامة", false, "unpaid", 0], ["تركيب تاج", false, "unpaid", 0]]);
const finAll = patientPlanFinance([planDone], [pay(1000, plan.id)], [], "p1").plans[0];
eq("دفعة كاملة تُغلق المراحل كلها بالترتيب", implantPlanRows(finAll).map((r) => r.status), ["paid", "paid", "paid", "paid", "paid"]);

// ───── ربط موعد المرحلة ببند الخطة
const surg = ap({ procedure: "زرع - جراحة", teeth: ["36"], extra: { implant: { stage: "جراحة" } } });
eq("موعد جراحة السنّ 36 ← بند الجراحة", stageItemForAppt([plan], surg)?.id, plan.items[0].id);
eq("سنّ مختلف ← لا بند", stageItemForAppt([plan], { ...surg, teeth: ["46"] }), undefined);
eq("موعد بلا سنّ ← أول بند للمرحلة", stageItemForAppt([plan], { ...surg, teeth: undefined })?.id, plan.items[0].id);
eq("موعد المرحلة بالاسم فقط (طبعة)", stageItemForAppt([plan], ap({ procedure: "زرع - طبعة" }))?.id, plan.items[2].id);
eq("مرحلة منجزة لا تُعاد", stageItemForAppt([planDone], surg), undefined);
eq("موعد ليس زرعًا", stageItemForAppt([plan], ap({ procedure: "حشو" })), undefined);
const other = { ...mkPlan(500, "46", 2), patientId: "p2" };
eq("خطة مريض آخر لا تُستعمل", stageItemForAppt([other], surg), undefined);
const older = mkPlan(1000, "36", 1);
const newer = mkPlan(1000, "36", 5);
eq("الأقدم خطة أولًا عند التكرار", stageItemForAppt([newer, older], surg)?.id, older.items[0].id);

// ───── دليل الميزات وحراس الربط
const g = GUIDE_ITEMS.find((i) => i.id === "implant-plan");
ok("بند الدليل implant-plan برقم 20", !!g && g.since === 20 && g.group === "patients" && !/\.(ts|tsx)\b|src\//.test(JSON.stringify(g)));
const visit = read("src/components/clinic/visit/VisitSheet.tsx");
ok("ورقة الزيارة: تعلّم المرحلة تلقائيًا وتقترح المستحق", /stageItemForAppt\(plans, appt\)/.test(visit) && /مستحق مراحل الزرع/.test(visit) && /releasedDue\(target, \[\.\.\.checked\]\)/.test(visit));
ok("إنهاء الزيارة: لا اقتراح مراحل مكرّرة لخطة الزرع", /isImplantPlan\(owner\)/.test(read("src/lib/visit/visitFlow.ts")));
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok("القسم يعرض الكتلة لمن يملك صلاحية المدفوعات", /can\("clinic_payments"\) \? <ImplantPlanBlock/.test(panel));
ok("الكتلة تنشئ الخطة بالمراحل", /addPlan\(patientId, implantPlanTitle\(toothTxt\), implantPlanItems\(amount, toothTxt\)\)/.test(read("src/components/clinic/plan/ImplantPlanBlock.tsx")));

console.log(fail ? `\n${fail} فشل` : "\nنجحت كل الاختبارات");
process.exit(fail ? 1 : 0);
