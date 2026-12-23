/** إخفاء ميزات عند الإطلاق: npx --yes tsx scripts/test-launch-hidden.ts */
import { readFileSync } from "fs";
import { LAUNCH_HIDDEN, effectiveUiMode, isHiddenBlock, isHiddenRoute } from "../src/lib/launchHidden";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(p, "utf8");

ok("القرار: الساعة وPlanner مخفيتان", LAUNCH_HIDDEN.watch && LAUNCH_HIDDEN.planner);
ok("لا كتل رئيسية مخفية (حُذفت المعرفة والأماكن)", !["prayer", "weather", "clinic", "docs", "recent"].some(isHiddenBlock));
ok("لا مسارات مخفية؛ الطقس والصلاة والودجت ظاهرة", !["/weather", "/weather-map", "/prayer", "/connect", "/work-setup?tab=places"].some(isHiddenRoute));

const lay = read("src/store/useHomeLayout.ts");
ok("التخطيط المحفوظ يُجبر المخفية على الإخفاء (الآلية باقية)", lay.includes("isHiddenBlock(d.id) ? true"));
ok("المحرّر لا يعرض الكتل المخفية للإطلاق", read("src/components/home/HomeEditor.tsx").includes("!isHiddenBlock(i.id)"));
ok("الإعداد الأول لا يعرضها", read("src/components/onboarding/UiStep.tsx").includes("!isHiddenBlock(b.id)"));
ok("قائمة أدوات Planner مصفّاة", read("src/app/planner/tools.tsx").includes("APP_ALL.filter((t) => !isHiddenRoute(t.path))"));
const c = read("src/app/connect.tsx");
ok("قسم الساعة محروس، والودجت والبطارية باقيان", c.includes("!LAUNCH_HIDDEN.watch") && c.includes("تحديث الودجت الآن") && c.includes("إعدادات البطارية"));

ok("B01: من اختار Planner يرى الكلاسيكية", LAUNCH_HIDDEN.planner && effectiveUiMode("planner") === "classic");
ok("B01: مسار Planner يعود للرئيسية", read("src/app/planner/_layout.tsx").includes('if (LAUNCH_HIDDEN.planner) return <Redirect href="/" />'));
ok("B01: Bento يبقى متاحًا في العيادة", !read("src/hooks/useBento.ts").includes("LAUNCH_HIDDEN"));
ok("B01: الضغط المطوّل لا يبدّل الواجهة", read("src/lib/ui.ts").includes("effectiveUiMode(mode) !== mode) return"));

if (failed) { console.log(`\nفشل ${failed}`); process.exit(1); }
console.log("\nكلها نجحت");
