/** إخفاء ميزات عند الإطلاق: npx --yes tsx scripts/tests/project/test-launch-hidden.ts */
import { readFileSync } from "fs";
import { LAUNCH_HIDDEN, isHiddenBlock, isHiddenRoute } from "../../../src/lib/guide/launchHidden";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(p, "utf8");

ok("لا كتل رئيسية مخفية (حُذفت المعرفة والأماكن)", !["prayer", "weather", "clinic", "docs", "recent"].some(isHiddenBlock));
ok("لا مسارات مخفية؛ الطقس والصلاة والودجت ظاهرة", !["/weather", "/weather-map", "/prayer", "/connect", "/work-setup?tab=places"].some(isHiddenRoute));

const lay = read("src/store/settings/useHomeLayout.ts");
ok("التخطيط المحفوظ يُجبر المخفية على الإخفاء (الآلية باقية)", lay.includes("isHiddenBlock(d.id) ? true"));
ok("المحرّر لا يعرض الكتل المخفية للإطلاق", read("src/components/home/HomeEditor.tsx").includes("!isHiddenBlock(i.id)"));
ok("الإعداد الأول لا يعرضها", read("src/components/onboarding/UiStep.tsx").includes("!isHiddenBlock(b.id)"));
const c = read("src/app/connect.tsx");
ok("قسم الساعة محروس، والودجت والبطارية باقيان", c.includes("!LAUNCH_HIDDEN.watch") && c.includes("تحديث الودجت الآن") && c.includes("إعدادات البطارية"));


if (failed) { console.log(`\nفشل ${failed}`); process.exit(1); }
console.log("\nكلها نجحت");
