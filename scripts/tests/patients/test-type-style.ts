/**
 * ز1 وز2 وز3: شكل أقسام أنماط المريض. تشغيل: npx --yes tsx scripts/tests/patients/test-type-style.ts
 * حرّاس مصدرية (الواجهة لا تُرسم هنا): أيقونات موحّدة، بلا ظل، زاوية موحّدة، حركة تحترم «تقليل الحركة».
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

const types = read("src/lib/patients/patientType.ts");
const block = types.slice(types.indexOf("export const PATIENT_TYPES"), types.indexOf("export const ALL_TYPE_KEYS"));
const icons = [...block.matchAll(/icon: "([a-z-]+)"/g)].map((m) => m[1]);
ok(icons.length === 5, "خمس أيقونات للأنماط الخمسة");
ok(icons.every((i) => i.endsWith("-outline")), "كل الأيقونات من الطراز المخطّط نفسه");
ok(new Set(icons).size === 5, "لا أيقونة مكررة بين الأنماط");
ok(!icons.includes("git-compare-outline") && !icons.includes("construct-outline"), "لا تتكرر أيقونتا «قبل/بعد» و«المخبر»");

const p = read("src/components/clinic/patient/PatientTypePanel.tsx");
const sec = p.slice(p.indexOf("function Section("), p.indexOf("function Line("));
ok(/width: 32, height: 32/.test(sec), "ز1: مربع أيقونة موحّد الحجم");
ok(!/shadow/i.test(sec) && !/UI\.shadow/.test(sec), "ز2: لا ظل في بطاقة القسم");
ok(/borderRadius: UI\.r\.inner/.test(sec), "ز2: زاوية موحّدة من UI.r.inner");
ok(/borderColor: Clr\.line3/.test(sec), "ز2: حدّ رفيع واحد");
ok(/isDark\(\)\s*\?\s*mix\(hex, "#FFFFFF"/.test(p), "ز2: تفتيح لون النص في الليلي");
ok(/LinearTransition/.test(sec) && /FadeIn/.test(sec) && /FadeOut/.test(sec), "ز3: انتقال عند الطيّ والفتح");
ok((p.match(/reduce \? undefined/g) ?? []).length >= 3, "ز3: تعطيل الحركة عند «تقليل الحركة»");
ok(/useReduceMotion\(\)/.test(sec), "ز3: القسم يقرأ «تقليل الحركة»");
ok(/\{bento \? \(\s*<Card>/.test(sec), "bento يبقى على Card كما كان");
ok(/<Section key=\{k\}[^>]*>\s*\{\(\) =>/.test(p), "المحتوى يبقى كسولًا (أ15)");

if (fail) {
  console.log(`فشل ${fail}`);
  process.exit(1);
}
console.log("نجح test-type-style");
