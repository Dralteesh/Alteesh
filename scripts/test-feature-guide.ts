/** npx --yes tsx scripts/test-feature-guide.ts */
import { existsSync, readFileSync } from "node:fs";
import { GUIDE_GROUPS, GUIDE_ITEMS, GUIDE_VERSION, guideMode, guideSections, isNewItem, promptItems } from "../src/lib/featureGuide";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const read = (p: string) => readFileSync(p, "utf8");

// ───── سلامة المحتوى
const ids = GUIDE_ITEMS.map((i) => i.id);
ok("معرّفات البنود فريدة", new Set(ids).size === ids.length);
ok("كل بند له عنوان ووصف ومسار وخطوات", GUIDE_ITEMS.every((i) => i.title && i.what && i.where && i.steps.length > 0 && i.steps.every((s) => s.trim())));
ok("المجموعات معروفة", GUIDE_ITEMS.every((i) => GUIDE_GROUPS.some((g) => g.id === i.group)));
ok("since عدد صحيح ≥ 1", GUIDE_ITEMS.every((i) => Number.isInteger(i.since) && i.since >= 1));
ok("GUIDE_VERSION = أعلى since", GUIDE_VERSION === Math.max(...GUIDE_ITEMS.map((i) => i.since)));
const versions = [...new Set(GUIDE_ITEMS.map((i) => i.since))].sort((a, b) => a - b);
ok("الإصدارات متصلة بلا فجوات (1،2،3...)", versions.every((v, i) => v === i + 1));
ok("الجولة الأولى (since=1) فيها بنود tour", GUIDE_ITEMS.some((i) => i.tour && i.since === 1));
ok("الجولة قصيرة (≤ 8 بنود)", GUIDE_ITEMS.filter((i) => i.tour).length <= 8);

// كل رابط يشير لشاشة موجودة
const fileFor = (href: string) => {
  const p = href.replace(/^\//, "").split("?")[0];
  return [`src/app/${p}.tsx`, `src/app/${p}/index.tsx`, `src/app/(tabs)/${p}.tsx`].some(existsSync);
};
for (const it of GUIDE_ITEMS) if (it.href) ok(`${it.id}: الرابط ${it.href} له شاشة`, fileFor(it.href));
ok("شاشة /guide موجودة", existsSync("src/app/guide.tsx"));

// ───── السؤال الذي ظهر الدليل لأجله
const rx = GUIDE_ITEMS.find((i) => i.id === "rx-new");
ok("بند «وصفة جديدة» يذكر الوصول من ملف المريض ← الجلسات ← الوصفات", !!rx && /الجلسات/.test(rx.where) && /الوصفات/.test(rx.where) && /وصفة جديدة/.test(rx.where));
ok("بند سجل الوصفات موجود", GUIDE_ITEMS.some((i) => i.id === "rx-log"));
const drugs = GUIDE_ITEMS.find((i) => i.id === "drugs");
ok("بند دليل الأدوية يشرح الوصول من بطاقة العيادة ← أدوات العيادة", !!drugs && /أدوات العيادة/.test(drugs.where) && /دليل الأدوية/.test(drugs.where) && drugs.href === "/clinic/drugs");

// ───── متى يظهر
ok("جهاز جديد (غير معرّف/0) ← جولة", guideMode(undefined) === "tour" && guideMode(0) === "tour");
ok("جهاز رأى الإصدار الحالي ← لا شيء", guideMode(GUIDE_VERSION) === null);
ok("جهاز رأى إصدارًا أقدم ← ما الجديد", GUIDE_VERSION < 2 || guideMode(GUIDE_VERSION - 1) === "new");
ok("نافذة الجولة = بنود tour فقط", promptItems(undefined).every((i) => i.tour) && promptItems(undefined).length > 0);
ok("لا نافذة عند اكتمال الرؤية", promptItems(GUIDE_VERSION).length === 0);
// محاكاة إضافة ميزة جديدة: since أكبر من المرئي يظهر وحده
const sim = { id: "sim", since: GUIDE_VERSION + 1 };
ok("محاكاة: البند الجديد وحده يُعدّ جديدًا", isNewItem({ ...GUIDE_ITEMS[0], ...sim }, GUIDE_VERSION) && !isNewItem(GUIDE_ITEMS[0], GUIDE_VERSION));
ok("جهاز في الجولة الأولى لا تظهر عنده شارات «جديد» على كل شيء", GUIDE_ITEMS.every((i) => !isNewItem(i, undefined)));

// ───── البحث
ok("بحث «وصفة» يجد بند الوصفة", guideSections("وصفة").some((s) => s.items.some((i) => i.id === "rx-new")));
ok("بحث «ادويه» (بلا همزة/تاء مربوطة) يجد دليل الأدوية", guideSections("ادويه").some((s) => s.items.some((i) => i.id === "drugs")));
ok("بحث بلا نتيجة يرجع فارغًا", guideSections("zzzxxx").length === 0);
ok("بلا بحث: كل البنود", guideSections("").reduce((n, s) => n + s.items.length, 0) === GUIDE_ITEMS.length);

// ───── التركيب في التطبيق
const layout = read("src/app/_layout.tsx");
ok("_layout يركّب GuidePrompt (ليس في نافذة العرض)", /isViewerWindow\(\) \? null : <GuidePrompt \/>/.test(layout));
const prompt = read("src/components/guide/GuidePrompt.tsx");
ok("النافذة لا تظهر فوق الإعداد الأولي ولا القفل ولا المنبّه", /\/onboarding/.test(prompt) && /\/ringing/.test(prompt) && /covering/.test(prompt) && /onboarded/.test(prompt));
ok("النافذة تحفظ الإصدار المقروء في الجهاز", /guideSeen: GUIDE_VERSION/.test(prompt));
ok("guideSeen محفوظ في partialize", /guideSeen: s\.guideSeen/.test(read("src/store/useDevice.ts")));
ok("القفل (جوال وويندوز) يعلن حالته", /useLockUi/.test(read("src/components/LockGate.tsx")) && /useLockUi/.test(read("src/components/LockGate.web.tsx")));
ok("رابط الدليل في الإعدادات والبحث وأدوات العيادة والواجهة الجديدة",
  /href="\/guide"/.test(read("src/app/settings.tsx")) && /href: "\/guide"/.test(read("src/app/search.tsx")) &&
  /path: "\/guide"/.test(read("src/components/clinic/ClinicToolsSheet.tsx")) && /href: "\/guide"/.test(read("src/app/planner/settings.tsx")));

if (failed) process.exit(1);
console.log("\nكل فحوص دليل الميزات نجحت");
