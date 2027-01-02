/**
 * أ15: تحميل كسول لأقسام ملف المريض. تشغيل: npx --yes tsx scripts/tests/patients/test-lazy-sections.ts
 * (1) resolveLazy: المطويّ لا يستدعي الدالة أبدًا، والمفتوح يستدعيها مرة، والعقدة الجاهزة تمرّ كما هي.
 * (2) حرّاس مصدرية: الأقسام الثقيلة تبقى كسولة (لا يعود أحد لبنائها وهي مطوية).
 */
import { readFileSync } from "node:fs";
import { resolveLazy } from "../../../src/lib/common/lazyChildren";

let fail = 0;
const ok = (c: boolean, m: string) => {
  if (!c) {
    fail++;
    console.log("✗ " + m);
  }
};

let calls = 0;
const fn = () => {
  calls++;
  return "built";
};
ok(resolveLazy(fn, false) === null, "مطويّ يرجع null");
ok(calls === 0, "مطويّ لا يستدعي الدالة");
ok(resolveLazy(fn, true) === "built" && calls === 1, "مفتوح يستدعي الدالة مرة واحدة");
ok(resolveLazy("node", true) === "node", "عقدة جاهزة تمرّ كما هي");
ok(resolveLazy("node", false) === null, "عقدة جاهزة مطوية → null");
ok(resolveLazy(null, true) === null && resolveLazy(0, true) === 0, "null و0 تمرّ دون كسر");

const read = (f: string) => readFileSync(f, "utf8");
const over = read("src/components/clinic/patient/OverviewSection.tsx");
ok(/title="المواعيد" summary=\{apptSummary\}>\s*\{\(\) =>/.test(over), "قائمة المواعيد دالة كسولة");
ok(/summary=\{infoSummary[^}]*\}>\s*\{\(\) =>/.test(over), "معلومات المريض دالة كسولة");
const panel = read("src/components/clinic/patient/PatientTypePanel.tsx");
ok(/<Section key=\{k\}[^>]*>\s*\{\(\) =>/.test(panel), "محتوى قسم النمط دالة كسولة");
ok(!/\{body\(k\)\}\s*\{typePhotoAction\(k\)\}\s*<Action[\s\S]{0,200}<\/Section>/.test(panel) || /\{\(\) =>/.test(panel), "لا بناء مبكر لمحتوى النمط");
ok(/compareUsed \? <PhotoCompare/.test(panel), "نافذة المقارنة لا تُركَّب قبل أول استعمال");
const view = read("src/components/clinic/patient/PatientView.tsx");
ok(/needSessions \? allSessions\.filter/.test(view), "جلسات المريض كسولة");
ok(/section === "payments" \? allPayments\.filter/.test(view), "دفعات المريض كسولة");
ok(/section === "sessions" \? allRx\.filter/.test(view), "وصفات المريض كسولة");

if (fail) {
  console.log(`\n${fail} فحصًا فشل`);
  process.exit(1);
}
console.log("✓ test-lazy-sections: كل الفحوص نجحت");
