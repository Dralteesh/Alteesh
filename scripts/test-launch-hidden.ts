/** إخفاء ميزات عند الإطلاق: npx --yes tsx scripts/test-launch-hidden.ts */
import { readFileSync } from "fs";
import { LAUNCH_HIDDEN, isHiddenBlock, isHiddenRoute } from "../src/lib/launchHidden";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(p, "utf8");

ok("القرار: المعرفة والأماكن والنوم والساعة مخفية", LAUNCH_HIDDEN.knowledge && LAUNCH_HIDDEN.places && LAUNCH_HIDDEN.sleep && LAUNCH_HIDDEN.watch);
ok("كتلتا المعرفة والأماكن مخفيتان", isHiddenBlock("knowledge") && isHiddenBlock("places"));
ok("باقي الكتل ظاهرة", !["prayer", "weather", "clinic", "alarms", "countdown"].some(isHiddenBlock));
ok("مسارات المعرفة وZIM والأماكن والنوم مخفية", ["/knowledge", "/knowledge-read", "/zim", "/zim-read", "/places", "/sleep", "/sleep-track", "/sleep-report"].every(isHiddenRoute));
ok("الطقس والصلاة والمنبّه والودجت ظاهرة", !["/weather", "/weather-map", "/prayer", "/alarm", "/connect", "/work-setup?tab=places"].some(isHiddenRoute));

const lay = read("src/store/useHomeLayout.ts");
ok("التخطيط المحفوظ يُجبر المخفية على الإخفاء", lay.includes("isHiddenBlock(d.id) ? true"));
ok("المحرّر لا يعرض الكتل المخفية للإطلاق", read("src/components/home/HomeEditor.tsx").includes("!isHiddenBlock(i.id)"));
ok("الإعداد الأول لا يعرضها", read("src/components/onboarding/UiStep.tsx").includes("!isHiddenBlock(b.id)"));
ok("بطاقة النوم في المنبّهات محروسة", read("src/components/alarm/list/AlarmsHeader.tsx").includes("!LAUNCH_HIDDEN.sleep"));
ok("قائمة أدوات Planner مصفّاة", read("src/app/planner/tools.tsx").includes("APP_ALL.filter((t) => !isHiddenRoute(t.path))"));
const c = read("src/app/connect.tsx");
ok("قسم الساعة محروس، والودجت والبطارية باقيان", c.includes("!LAUNCH_HIDDEN.watch") && c.includes("تحديث الودجت الآن") && c.includes("إعدادات البطارية"));

if (failed) { console.log(`\nفشل ${failed}`); process.exit(1); }
console.log("\nكلها نجحت");
