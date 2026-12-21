/**
 * B17: منطق الإعداد الأولي + حرّاس مصدرية للحالات الفارغة وشاشة الأعطال.
 * تشغيل: npx --yes tsx scripts/test-onboarding.ts
 */
import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import {
  LATER_STEPS, cleanPending, firstPending, nextPending, prevPending, nextStep, prevStep,
  canFinishNow, finishNowPending, workDefaults,
} from "../src/lib/onboardingFlow";
import { STEPS } from "../src/components/onboarding/constants";

let fail = 0;
const ok = (c: boolean, m: string) => {
  if (!c) { fail++; console.log("✗ " + m); }
};
const eq = (a: unknown, b: unknown, m: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (حصلنا ${JSON.stringify(a)})`);
const read = (f: string) => readFileSync(f, "utf8");

// ── ترتيب الخطوات والمؤجَّلات ──
eq(STEPS, ["account", "clinic", "work", "prayer", "ui", "app"], "ترتيب الخطوات العادي");
eq(LATER_STEPS, ["work", "prayer", "ui", "app"], "الخطوات القابلة للتأجيل");
eq(cleanPending(["app", "work", "bogus", "account"]), ["work", "app"], "المؤجَّلات: تُهمل غير القابلة للتأجيل وتُرتَّب");
eq(cleanPending(undefined), [], "المؤجَّلات: undefined → فارغة");
eq(cleanPending("work"), [], "المؤجَّلات: غير مصفوفة → فارغة");
eq(firstPending([]), null, "لا مؤجَّلات → null");
eq(firstPending(["ui", "prayer"]), "prayer", "أول مؤجَّلة بالترتيب لا بترتيب التخزين");
eq(nextPending("work", ["work", "ui"]), "ui", "التالية المؤجَّلة تتخطى الحالية");
eq(nextPending("app", ["work", "app"]), null, "لا مؤجَّلة بعد الأخيرة");
eq(prevPending("ui", ["work", "ui"]), "work", "السابقة المؤجَّلة");
eq(prevPending("work", ["work"]), null, "لا مؤجَّلة قبل الدوام");

// ── التنقل ──
eq(nextStep("account"), "clinic", "بعد الحساب: العيادة");
eq(nextStep("ui"), "app", "بعد الرئيسية: التطبيق");
eq(nextStep("app"), "app", "بعد الأخيرة تبقى app (لا خروج عن المصفوفة)");
eq(prevStep("clinic", null), "account", "رجوع من العيادة");
eq(prevStep("account", null), null, "لا رجوع من الحساب");
eq(prevStep("join", null), "account", "رجوع من الدعوة إلى الحساب");
eq(prevStep("me", "doctor"), null, "المدعو الطبيب لا يعود من me إلى شاشة الرمز");
eq(prevStep("prayer", "doctor"), "me", "المدعو الطبيب: رجوع الصلاة إلى me");
eq(prevStep("prayer", "secretary"), "account", "المدعو غير الطبيب: رجوع الصلاة إلى الحساب");
eq(prevStep("prayer", null), "work", "المالك: رجوع الصلاة إلى الدوام");

// ── إنهاء الآن ──
ok(canFinishNow("work", false) && canFinishNow("prayer", false) && canFinishNow("ui", false), "«إنهاء الآن» في الدوام والصلاة والرئيسية");
ok(!canFinishNow("clinic", false) && !canFinishNow("app", false) && !canFinishNow("account", false), "لا «إنهاء الآن» في الحساب والعيادة والتطبيق");
ok(!canFinishNow("work", true), "لا «إنهاء الآن» في وضع الاستكمال");
eq(finishNowPending("work", null, false), ["work", "prayer", "ui", "app"], "إنهاء من الدوام يؤجّل الباقي");
eq(finishNowPending("prayer", null, false), ["prayer", "ui", "app"], "إنهاء من الصلاة لا يؤجّل الدوام (أُنجز)");
eq(finishNowPending("work", "doctor", false), ["prayer", "ui", "app"], "المدعو لا يُؤجَّل له الدوام");
eq(finishNowPending("ui", null, true), ["ui"], "القفل مفعّل: لا تُؤجَّل خطوة التطبيق");

// ── الدوام الافتراضي: لا تضيع قيمة صالحة ولا تُحفظ قيمة فاسدة ──
eq(workDefaults([3, 1, 2], "08:00", "16:00"), { workDays: [1, 2, 3], workFrom: "08:00", workTo: "16:00" }, "دوام صالح يُحفظ مرتّبًا");
eq(workDefaults([], "08:00", "16:00"), { workDays: [6, 0, 1, 2, 3, 4], workFrom: "09:00", workTo: "20:00" }, "بلا أيام → الافتراضي (الجمعة عطلة)");
eq(workDefaults([1], "18:00", "09:00"), { workDays: [6, 0, 1, 2, 3, 4], workFrom: "09:00", workTo: "20:00" }, "وقت نهاية قبل البداية → الافتراضي");
const input = [3, 1];
workDefaults(input, "08:00", "16:00");
eq(input, [3, 1], "الدالة لا تعدّل المصفوفة الأصلية");

// ── الإعداد بلا اختيار واجهة ──
const ui = read("src/components/onboarding/UiStep.tsx");
ok(!/Segmented|setUiMode|المنظّم/.test(ui), "UiStep: لا اختيار واجهة");
ok(ui.includes("!isHiddenBlock(b.id)"), "UiStep: الكتل المخفية للإطلاق لا تُعرض");
const ob = read("src/app/onboarding.tsx");
ok(!/setUiMode|uiMode,|\{ uiMode \}/.test(ob), "onboarding: لا كتابة لوضع الواجهة");
ok(ob.includes('effectiveUiMode(saved.uiMode) !== "planner"'), "onboarding: مستخدم Planner القديم يرى الكلاسيكية واختياره محفوظ");
ok(/from "@\/lib\/onboardingFlow"/.test(ob), "onboarding يستعمل منطق onboardingFlow");

// ── الحالات الفارغة: زر إجراء يوجّه للخطوة التالية ──
const day = read("src/components/clinic/hub/DayTab.tsx");
ok((day.match(/actionLabel=\{rwAppt \? "حجز موعد"/g) ?? []).length === 2, "يوم بلا مواعيد (كلاسيكي وbento): زر حجز لمن يملك الصلاحية");
ok(/title="يوم فارغ"[^>]*actionLabel="إضافة" onAction=\{addHere\}/.test(read("src/app/(tabs)/calendar.tsx")), "التقويم: اليوم الفارغ فيه زر إضافة");
ok(/title="لا مستندات بعد"[^>]*actionLabel="إضافة مستند" onAction=\{add\}/.test(read("src/app/(tabs)/documents.tsx")), "المستندات: الفارغة فيها زر إضافة");
ok(/title="لا يوجد مرضى"/.test(read("src/components/clinic/hub/PatientsPane.tsx")) && /actionLabel=\{rwPat/.test(read("src/components/clinic/hub/PatientsPane.tsx")), "المرضى: الفارغة فيها زر مريض جديد");
ok(/title="يوم هادئ"[^>]*actionLabel="إضافة"/.test(read("src/app/(tabs)/index.tsx")), "الرئيسية: اليوم الهادئ فيه زر إضافة");

// ── شاشة الأعطال ──
const crash = read("src/components/CrashScreen.tsx");
ok(crash.includes("أبلغ عن مشكلة") && crash.includes("buildProblemReport"), "CrashScreen: زر «أبلغ عن مشكلة» يبني البلاغ");
const rep = crash.slice(crash.indexOf("const report"), crash.indexOf("const dark"));
ok(rep.length > 100 && !/error/i.test(rep) && !/\{error/.test(crash), "CrashScreen: لا يعرض ولا يرسل نص الخطأ");
ok(!/useRouter|expo-router|@\/store|@\/hooks|@\/design/.test(crash), "CrashScreen: بلا تنقّل ولا متاجر ولا ثيم (قد تكون سبب العطل)");
ok(existsSync("src/app/+not-found.tsx") && read("src/app/+not-found.tsx").includes("الرئيسية"), "شاشة «الصفحة غير موجودة» عربية وفيها زر الرئيسية");
ok(/export \{ CrashScreen as ErrorBoundary \}/.test(read("src/app/_layout.tsx")), "الجذر يستعمل CrashScreen كـErrorBoundary");

if (fail) {
  console.log(`\n${fail} فحصًا فشل`);
  process.exit(1);
}
console.log("✓ test-onboarding: كل الفحوص نجحت");
