/**
 * ز4 وز5: حالات فارغة بزر إجراء + هيكل تحميل لملف المريض. تشغيل: npx --yes tsx scripts/test-empty-skeleton.ts
 * حرّاس مصدرية (الواجهة لا تُرسم هنا): تمنع رجوع رسالة «لا يوجد» الصامتة وتمنع إزالة الهيكل.
 */
import { readFileSync } from "node:fs";

let fail = 0;
const ok = (c: boolean, m: string) => {
  if (!c) {
    fail++;
    console.log("✗ " + m);
  }
};
const read = (f: string) => readFileSync(f, "utf8");
const P = "src/components/clinic/patient/";

const over = read(P + "OverviewSection.tsx");
ok(/title="لا مواعيد"\s+actionLabel=\{rwAppt \? "حجز موعد"/.test(over), "المواعيد الفارغة: زر حجز لمن يملك الصلاحية فقط");
const sess = read(P + "SessionsSection.tsx");
ok(/title="لا جلسات مسجّلة"[^>]*actionLabel="تسجيل أول جلسة" onAction=\{onOpenSession\}/.test(sess), "الجلسات الفارغة (كلاسيكي): زر تسجيل");
const pay = read(P + "PaymentsSection.tsx");
ok(/title="لا دفعات" actionLabel=\{money\.balance > 0 \?/.test(pay), "الدفعات الفارغة (كلاسيكي): زر فقط إن كان على المريض رصيد");
const bs = read("src/components/bento/screens/PatientSessionsBento.tsx");
ok(/title="لا جلسات مسجّلة"[^>]*actionLabel="تسجيل أول جلسة"/.test(bs), "الجلسات الفارغة (bento): زر تسجيل");
const bp = read("src/components/bento/screens/PatientPaymentsBento.tsx");
ok(/title="لا دفعات" actionLabel=\{owes \?/.test(bp), "الدفعات الفارغة (bento): زر فقط إن كان على المريض رصيد");
const ph = read(P + "PhotosSection.tsx");
ok(/title="لا صور من هذا النوع" actionLabel="عرض كل الصور" onAction=\{\(\) => setKind\("all"\)\}/.test(ph), "فلتر صور فارغ: زر «عرض كل الصور»");
const tp = read("src/components/clinic/PatientTypePanel.tsx");
ok(/f\.length === 0 \? <Action label="حجز موعد زرع"/.test(tp), "زرع بلا مواعيد: زر حجز");
ok(/f \? null : <Action label="حجز فلورايد/.test(tp), "أطفال بلا موعد فلورايد: زر حجز");
ok(/myLabs\.length === 0 \? "طلب مخبر جديد"/.test(tp), "تيجان بلا طلبات: زر طلب مخبر");

const view = read(P + "PatientView.tsx");
ok(/const ready = useAfterInteractions\(\)/.test(view), "الملف يستعمل useAfterInteractions");
ok(/\{!ready \? \(/.test(view) && /<SkeletonList count=\{3\}/.test(view), "هيكل التحميل موجود قبل الجاهزية");
const afterHook = view.indexOf("useAfterInteractions()");
ok(afterHook > 0 && afterHook < view.indexOf("if (!patient)"), "الخطّاف قبل أي return مبكر (قواعد React)");
for (const sec of ["OverviewSection", "TeethSection", "PhotosSection", "SessionsSection", "PaymentsSection"]) {
  ok(view.indexOf("{!ready ?") < view.indexOf("<" + sec), sec + " داخل فرع الجاهزية");
}
const hook = read("src/hooks/useAfterInteractions.ts");
ok(/runAfterInteractions/.test(hook) && /setTimeout\(go, maxWaitMs\)/.test(hook), "الخطّاف له مهلة قصوى فلا يعلق الهيكل");

if (fail) {
  console.log(`\n${fail} فحصًا فشل`);
  process.exit(1);
}
console.log("✓ test-empty-skeleton: كل الفحوص نجحت");
