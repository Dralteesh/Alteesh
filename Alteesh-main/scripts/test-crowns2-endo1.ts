/**
 * دفعة crowns2-endo1 (و4 وو5 وهـ1): اقتراح حجز التركيب، كفالة التاج، خطوات العصب.
 * تشغيل: npx --yes tsx scripts/test-crowns2-endo1.ts
 */
import { readFileSync } from "node:fs";
import { addYears, warrantyFrom, warrantyInfo } from "../src/lib/labFlow";
import { ENDO_STEPS, endoProgress, endoSteps, suggestsFitting } from "../src/lib/patientType";
import { GUIDE_ITEMS } from "../src/lib/featureGuide";

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const ok = (name: string, c: boolean) => eq(name, c, true);
const read = (p: string) => readFileSync(p, "utf8");
const T = "2026-12-19";
const lab = (o: Record<string, unknown> = {}) => ({ id: "l1", patientId: "p", work: "تاج", sentOn: "2026-12-01", status: "sent", paid: false, createdAt: 1, ...o }) as any;
const appt = (o: Record<string, unknown> = {}) => ({ id: "a", patientId: "p", date: "2026-12-25", startTime: "10:00", durationMin: 30, procedure: "x", status: "scheduled", createdAt: 1, ...o }) as any;
const ses = (procedure: string, o: Record<string, unknown> = {}) => ({ id: procedure, patientId: "p", date: T, procedure, cost: 0, ...o }) as any;

// ───── و4: اقتراح حجز التركيب
eq("عند المخبر ← وصل بلا موعد: يُقترح", suggestsFitting(lab(), "received", [], T), true);
eq("عند المخبر ← وصل وللمريض موعد قادم: لا", suggestsFitting(lab(), "received", [appt()], T), false);
eq("وصل ← تجربة (القطعة عنده أصلًا): لا", suggestsFitting(lab({ status: "received" }), "trial", [], T), false);
eq("عند المخبر ← تجربة: يُقترح", suggestsFitting(lab(), "trial", [], T), true);
eq("عند المخبر ← رُكّب: لا", suggestsFitting(lab(), "fitted", [], T), false);
eq("انطباع ← عند المخبر: لا", suggestsFitting(lab({ status: "impression" }), "sent", [], T), false);
eq("موعد ملغى لا يمنع الاقتراح", suggestsFitting(lab(), "received", [appt({ status: "cancelled" })], T), true);

// ───── و5: الكفالة
eq("سنة", addYears("2026-12-19", 1), "2027-12-19");
eq("5 سنوات", warrantyFrom("2026-12-19", 5), "2031-12-19");
eq("29 شباط ← 1 آذار في سنة غير كبيسة", addYears("2028-02-29", 1), "2029-03-01");
eq("بلا كفالة", warrantyInfo(lab(), T), { state: "none" });
eq("سارية", warrantyInfo(lab({ warrantyUntil: "2027-01-18" }), T), { state: "active", until: "2027-01-18", daysLeft: 30 });
eq("آخر يوم: سارية 0 يوم", warrantyInfo(lab({ warrantyUntil: T }), T).state, "active");
eq("منتهية", warrantyInfo(lab({ warrantyUntil: "2026-12-18" }), T).state, "expired");

// ───── هـ1: خطوات العصب
const names = ENDO_STEPS.map((s) => s.key);
eq("الخطوات الأربع بالترتيب", names, ["open", "clean", "temp", "final"]);
ok("جلسة كل خطوة تطابق تعبيرها وتُعدّ عصبًا", ENDO_STEPS.every((s) => s.rx.test(s.session) && /عصب/.test(s.session)));
ok("جلسة خطوة لا تطابق تعبير خطوة غيرها", ENDO_STEPS.every((s) => ENDO_STEPS.filter((o) => o.key !== s.key && o.rx.test(s.session)).length === 0));
eq("بلا جلسات: أول خطوة تالية", endoSteps([], "p").next?.key, "open");
eq("بلا جلسات: 0 منجز", endoSteps([], "p").doneCount, 0);
eq("بعد الفتح: التالية التنظيف", endoSteps([ses("فتح وتحضير (عصب)")], "p").next?.key, "clean");
eq("بعد المؤقت: 3 منجزة والتالية النهائي", [endoSteps([ses("حشو مؤقت (عصب)")], "p").doneCount, endoSteps([ses("حشو مؤقت (عصب)")], "p").next?.key], [3, "final"]);
eq("النهائي وحده يعدّ ما قبله منجزًا", [endoSteps([ses("حشو نهائي (عصب)")], "p").doneCount, endoSteps([ses("حشو نهائي (عصب)")], "p").next], [4, null]);
eq("جلسة ليست عصبًا لا تُحتسب", endoSteps([ses("تنظيف أسنان")], "p").doneCount, 0);
eq("جلسة مريض آخر لا تُحتسب", endoSteps([ses("فتح وتحضير (عصب)", { patientId: "q" })], "p").doneCount, 0);
eq("الخطوة من الملاحظات", endoSteps([ses("معالجة لبية", { notes: "تنظيف الأقنية" })], "p").next?.key, "temp");
eq("متوافق مع endoProgress.finalDone", [endoSteps([ses("حشو نهائي (عصب)")], "p").next === null, endoProgress([ses("حشو نهائي (عصب)")], "p").finalDone], [true, true]);

// ───── حرّاس التركيب
const hook = read("src/hooks/useLabAdvance.ts");
ok("الخطاف: يسجّل fittedOn ويقترح الحجز بمعاملات جاهزة", hook.includes("fittedOn: o.fittedOn ?? today") && hook.includes("suggestsFitting(") && hook.includes('procedure: "تاج / جسر - تركيب"') && hook.includes("labOrderId: o.id"));
for (const f of ["src/app/clinic/lab.tsx", "src/components/bento/screens/LabBento.tsx"]) {
  const s = read(f);
  ok(`${f}: التقدّم عبر useLabAdvance وكفالة`, s.includes("useLabAdvance()") && s.includes("advance(o, next)") && s.includes("<LabWarranty"));
}
ok("الجدول يتقدّم بنفس الخطاف عبر الشاشتين", read("src/app/clinic/lab.tsx").includes("onAdvance={advance}") && read("src/components/bento/screens/LabBento.tsx").includes("onAdvance={advance}"));
const panel = read("src/components/clinic/PatientTypePanel.tsx");
ok("الملف: الخطوات بالخطاف وكفالة وخطوات عصب", panel.includes("advance(o, st.key)") && panel.includes("<LabWarranty") && panel.includes("endoSteps(sessions, patientId)") && panel.includes("الخطوة التالية: "));
ok("النوع: fittedOn وwarrantyUntil اختياريان", /fittedOn\?: string/.test(read("src/types/extras.ts")) && /warrantyUntil\?: string/.test(read("src/types/extras.ts")));
ok("دليل الميزات: البندان", GUIDE_ITEMS.some((i) => i.id === "crown-fit-warranty") && GUIDE_ITEMS.some((i) => i.id === "endo-steps"));

console.log(fail ? `\n✗ ${fail} فشل` : "\n✓ كل الفحوص نجحت");
process.exit(fail ? 1 : 0);
