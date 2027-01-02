/**
 * حارس صلاحيات الشاشات: npx --yes tsx scripts/tests/account/test-screen-guards.ts
 * كل شاشة في src/app/clinic يجب أن تكون: (1) مغلّفة بـ withAccess، أو (2) مستثناة عمدًا هنا وتفحص can() داخليًا،
 * أو (3) بلا بيانات عيادة. وكل مسار في PATH_TABLE يجب أن تغلّفه شاشته بنفس الجدول، فلا تظهر أداة تُفتح فارغة
 * ولا تُضاف شاشة حساسة بلا حجب. (الخادم/RLS هو المرجع للبيانات؛ هذا لتجربة الواجهة.)
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { PATH_TABLE } from "../../../src/lib/account/permissions";

/** الشاشة التي صارت غلافًا: اقرأ نسخة bento التي تعرضها */
const bentoOf = (src: string): string => {
  const m = src.match(/from "@\/(components\/bento\/screens\/\w+)"/);
  return m ? readFileSync(`src/${m[1]}.tsx`, "utf8") : "";
};

/** شاشات يقرؤها أكثر من دور وتفحص can() داخليًا لإخفاء الأجزاء الحساسة */
const INLINE: Record<string, string> = {
  "drugs": "قراءة للسكرتارية والمساعد، والكتابة بـ can داخلي",
  "followups": "مرضى/مواعيد: قراءة لكل الأدوار",
  "inventory": "المخزون: قراءة لكل الأدوار، كتابة بـ can",
  "lab": "طلبات المخبر: قراءة لكل الأدوار",
  "waitlist": "قائمة الانتظار: قراءة لكل الأدوار",
  "settings": "إعدادات العيادة: قراءة للجميع، تعديل بـ can",
  "prices": "قائمة الأسعار والباقات: قراءة، كتابة بـ can",
  "search": "بحث: يخفي المال عمّن لا يراه",
  "patient-docs": "يرشّح الوثائق بـ can لكل نوع",
};
/** شاشات بلا بيانات عيادة */
const NO_DATA: Record<string, string> = { today: "تحويل إلى تبويب اليوم، لا بيانات فيه", procedures: "ترتيب قائمة إجراءات محلية في الإعدادات" };

const root = "src/app/clinic";
const screens: Record<string, string> = {};
for (const f of readdirSync(root)) {
  const p = `${root}/${f}`;
  if (statSync(p).isDirectory()) {
    for (const g of readdirSync(p)) if (g.endsWith(".tsx") && !g.startsWith("_")) screens[`${f}/${g.slice(0, -4)}`] = readFileSync(`${p}/${g}`, "utf8");
  } else if (f.endsWith(".tsx") && !f.startsWith("_")) screens[f.slice(0, -4)] = readFileSync(p, "utf8");
}
delete screens["(tabs)/_layout"];

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${msg}`);
};
const wrapped = (s: string) => s.match(/export default (?:withDrawer\(\s*)?withAccess\(\s*\w+,\s*"([^"]+)"/)?.[1];

for (const [name, src] of Object.entries(screens)) {
  const route = `/clinic/${name}`;
  const table = wrapped(src);
  const want = PATH_TABLE[route];
  if (want) {
    check(table === want, `${route}: مغلّفة بنفس جدول PATH_TABLE (${want})${table === want ? "" : ` ← وُجد ${table ?? "بلا withAccess"}`}`);
  } else if (table) {
    check(true, `${route}: مغلّفة (${table})`);
  } else if (name in INLINE) {
    check(/\bcan\(|canAccess\(/.test(src + bentoOf(src) + (name === "search" ? readFileSync("src/app/search.tsx", "utf8") : "")), `${route}: مستثناة (${INLINE[name]}) وتفحص can() داخليًا`);
  } else if (name in NO_DATA) {
    check(true, `${route}: بلا بيانات عيادة (${NO_DATA[name]})`);
  } else {
    check(false, `${route}: غير مغلّفة ولا مستثناة عمدًا. غلّفها بـ withAccess أو أضفها للاستثناءات مع السبب`);
  }
}

// لا استثناءات ميتة
for (const k of [...Object.keys(INLINE), ...Object.keys(NO_DATA)]) check(k in screens, `استثناء قائم: ${k}`);
// كل مسار في PATH_TABLE له شاشة
for (const route of Object.keys(PATH_TABLE)) check(route.replace("/clinic/", "") in screens, `PATH_TABLE: ${route} له شاشة`);

console.log(failed ? `\n✗ فشل ${failed}` : `\n✓ ${Object.keys(screens).length} شاشة محروسة`);
process.exit(failed ? 1 : 0);
