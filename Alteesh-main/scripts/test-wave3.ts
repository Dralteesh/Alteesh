/** الموجة 3: C2 (تسريب «الإحصاءات») + D12 (صيانة البيانات) + E1 (إعدادات الصلاة) + F7 (المظهر). npx --yes tsx scripts/test-wave3.ts */
import { existsSync, readFileSync } from "fs";
import { PATH_TABLE, canAccess, type Grants } from "../src/lib/permissions";
import { MORE_SCREENS, SIDEBAR, navAllowed } from "../src/lib/desktopNav";
import type { ClinicRole } from "../src/lib/clinicOrg";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(`${__dirname}/../src/${p}`, "utf8");
const has = (p: string, s: string | RegExp) => (typeof s === "string" ? read(p).includes(s) : s.test(read(p)));

// ───── C2: لا طريق يعرض الربح أو الإحصاءات بلا صلاحية ─────
const roles: ClinicRole[] = ["owner", "doctor", "secretary", "assistant", "nurse"];
const withA = Object.fromEntries(roles.map((r) => [r, canAccess(r, "@analytics")]));
ok("الربح للمالك والطبيب فقط افتراضيًا", withA.owner && withA.doctor && !withA.secretary && !withA.assistant && !withA.nurse);
const grant: Grants = { analytics: 1 };
ok("تخصيص «الإحصاءات» يفتحها لسكرتيرة، وتخصيص 0 يحجبها عن الطبيب",
  canAccess({ role: "secretary", grants: grant }, "@analytics") && !canAccess({ role: "doctor", grants: { analytics: 0 } }, "@analytics"));
ok("المسارات: الربح والإحصاءات مربوطان بصلاحية «الإحصاءات»", PATH_TABLE["/clinic/profit"] === "@analytics" && PATH_TABLE["/clinic/insights"] === "@analytics");
for (const f of ["profit", "insights"]) ok(`${f}: الحارس على الشاشة`, has(`app/clinic/${f}.tsx`, `withAccess(`) && has(`app/clinic/${f}.tsx`, `"@analytics")`));
ok("بطاقة الخطة تخفي مصاريف الخطة وربحها", has("components/clinic/plan/PlanCard.tsx", 'f.expenses > 0 && can("@analytics")'));
ok("«دخلي الشهري» لا يحسب صافي العيادة ولا يعرضه بلا صلاحية",
  has("app/income.tsx", 'useRole().can("@analytics")') && has("app/income.tsx", "payments: seesProfit ? payments : []") && has("app/income.tsx", "expenses: seesProfit ? expenses : []") && has("app/income.tsx", "{seesProfit ? ("));
ok("مالية Planner: المصاريف والصافي والروابط حسب الصلاحية",
  has("app/planner/money.tsx", 'can("@analytics")') && has("app/planner/money.tsx", "{seesProfit ? (") && has("app/planner/money.tsx", "items={links}") && has("app/planner/money.tsx", "LINKS.filter("));
ok("البحث لا يعرض شاشة لا يملك الدور صلاحيتها", has("app/search.tsx", "const need = PATH_TABLE[d.href];") && has("app/search.tsx", "if (need && !can(need)) continue;"));
ok("قائمة أدوات العيادة وشريط سطح المكتب يُفلتران بالصلاحية", has("components/clinic/ClinicToolsSheet.tsx", "can(PATH_TABLE[t.path])") && has("lib/desktopNav.ts", "export function navAllowed"));
const nav = [...SIDEBAR, ...MORE_SCREENS].filter((n) => n.href === "/clinic/profit" || n.href === "/clinic/insights");
ok("عنصرا الربح والإحصاءات في الشريط يختفيان عن السكرتيرة والممرضة", nav.length >= 1 && nav.every((n) => !navAllowed(n, "secretary") && !navAllowed(n, "nurse") && navAllowed(n, "doctor")));
ok("كل مسار في PATH_TABLE له ملف شاشة", Object.keys(PATH_TABLE).every((p) => existsSync(`${__dirname}/../src/app${p}.tsx`) || existsSync(`${__dirname}/../src/app${p}/index.tsx`)));

// ───── D12: صيانة البيانات في إعدادات العيادة فقط ─────
const MAINT = ["/clinic/link-payments", "/clinic/link-appts", "/clinic/import"];
const cs = read("app/clinic/settings.tsx");
ok("قسم «صيانة البيانات» في إعدادات العيادة يحوي الروابط الثلاثة", cs.includes('title="صيانة البيانات"') && MAINT.every((h) => cs.includes(`href="${h}"`)));
ok("ربط الدفعات والمواعيد مشروطان بصلاحيتهما", cs.includes('can("clinic_payments") ? <SettingsLink') && cs.includes('can("clinic_appointments") ? <SettingsLink'));
for (const f of ["app/settings.tsx", "components/clinic/ClinicToolsSheet.tsx", "app/planner/clinic.tsx", "app/planner/money.tsx"]) ok(`${f}: لا روابط صيانة`, MAINT.every((h) => !has(f, h)));
ok("desktopNav: لا «استيراد» في القوائم اليومية", ![...SIDEBAR, ...MORE_SCREENS].some((n) => n.href === "/clinic/import"));
ok("المسارات القديمة باقية", MAINT.every((h) => existsSync(`${__dirname}/../src/app${h}.tsx`)));

// ───── E1: إعدادات الصلاة صفحة واحدة ─────
const ps = read("app/prayer-settings.tsx");
ok("أقسام الصلاة الأربعة", ["location", "calc", "mosque", "reminders"].every((k) => ps.includes(`key: "${k}"`)));
ok("الصفحة تعرض أجسام الأقسام", ["PrayerLocationBody", "PrayerCalcBody", "MosqueBody", "PrayerRemindersBody"].every((c) => ps.includes(`<${c}`)));
ok("‎mosque‎ يحوّل إلى قسم المسجد", has("app/mosque.tsx", 'href="/prayer-settings?s=mosque"'));
ok("‎reminders-prayer‎ يحوّل إلى التذكيرات والأذكار", has("app/reminders-prayer.tsx", "/prayer-settings?s=dhikr") && has("app/reminders-prayer.tsx", "/prayer-settings?s=reminders"));
ok("الأجسام المنقولة موجودة", ["PrayerLocationBody", "PrayerCalcBody", "MosqueBody", "PrayerRemindersBody"].every((c) => existsSync(`${__dirname}/../src/components/prayer/settings/${c}.tsx`)));
ok("أدوات الصلاة تفتح الأقسام مباشرة", has("components/prayer/PrayerToolsSheet.tsx", 'params: { s: "mosque" }') && has("components/prayer/PrayerToolsSheet.tsx", 'params: { s: "dhikr" }'));
ok("لا تنقّل مباشر لمسارات الصلاة القديمة", !/"\/(mosque|reminders-prayer)"/.test(["components/prayer/scenic/PrayerPanel.tsx", "components/prayer/scenic/ScenicHeader.tsx", "components/prayer/screens/PrayerScreenClassic.tsx", "components/prayer/PrayerToolsSheet.tsx", "app/planner/tools.tsx"].map(read).join("\n")));

// ───── F7: صفحة المظهر الواحدة ─────
const ap = read("app/appearance.tsx");
ok("أقسام المظهر الأربعة", ["mode", "look", "home", "types"].every((k) => ap.includes(`key: "${k}"`)));
ok("الصفحة تعرض أجسام الأقسام", ["ModeFontBody", "UiPrefsBody", "HomeLookBody", "TypesLogosBody"].every((c) => ap.includes(`<${c}`)));
ok("‎ui-prefs‎ يحوّل إلى قسم الشكل", has("app/ui-prefs.tsx", 'href="/appearance?s=look"'));
ok("الإعدادات: رابط مظهر واحد ولا بقايا للمظهر المتفرق", (read("app/settings.tsx").match(/href="\/appearance"/g) ?? []).length === 1 && !has("app/settings.tsx", "themeMode") && !has("app/settings.tsx", "fontScale"));
ok("لا شاشة تشير إلى ‎/ui-prefs‎ غير التحويل", !has("lib/featureGuide.ts", "/ui-prefs") && !has("app/search.tsx", "/ui-prefs") && !has("app/settings.tsx", "/ui-prefs"));
ok("خيار الواجهة غير موجود في المظهر (A3)", !/uiMode|uiFallback/.test(["app/appearance.tsx", "components/settings/appearance/UiPrefsBody.tsx"].map(read).join("\n")));

if (failed) process.exit(1);
