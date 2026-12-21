// F2/F4: مداخل الوصول وعمق ≤ 3 وخريطة بلا ⚠: npx --yes tsx scripts/test-access-depth.ts
import { readFileSync } from "node:fs";
import { LAUNCH_HIDDEN } from "../src/lib/launchHidden";
import { PATH_TABLE } from "../src/lib/permissions";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(p, "utf8");

const map = read("docs/launch/1-FEATURE-MAP-AR.md");
ok("F4: لا علامة ⚠ في أي صف جدول بالخريطة", !map.split("\n").some((l) => l.startsWith("|") && l.includes("⚠")));

const home = read("src/app/(tabs)/index.tsx");
ok("F4: زر البحث ظاهر في ترويسة الرئيسية بجانب الإعدادات", home.includes("<SearchButton />") && home.includes("<SettingsButton />"));
ok("F4: زر البحث يفتح /search", /push\("\/search"/.test(read("src/components/ui/SearchButton.tsx")));
for (const r of ["/qibla", "/quran", "/prayer-stats"]) ok(`F4: قائمة الصلاة المطوّلة تفتح ${r} مباشرة`, home.includes(`router.push("${r}"`));

const tools = read("src/components/clinic/ClinicToolsSheet.tsx");
ok("F4: كتالوج التشخيصات في أدوات العيادة", tools.includes('path: "/clinic/diagnosis-catalog"'));
ok("F4: قوالب واتساب في أدوات العيادة", tools.includes('path: "/wa-templates"'));
ok("F4: كتالوج التشخيصات محروس بصلاحية المرضى مثل التشخيص", PATH_TABLE["/clinic/diagnosis-catalog"] === PATH_TABLE["/clinic/diagnosis"]);

// F2: النوم: مدخلان بضغطتين، محروسان بالعلم المخفي (قرار الإطلاق يبقى ساريًا)
const settings = read("src/app/settings.tsx");
ok("F2: الإعدادات ← النوم محروس بـ LAUNCH_HIDDEN.sleep", /LAUNCH_HIDDEN\.sleep \? null : <SettingsLink[^>]*href="\/sleep"/.test(settings));
const al = read("src/components/home/UpcomingAlarmsCard.tsx");
ok("F2: ضغط مطوّل على بطاقة المنبّهات ← النوم محروس بالعلم", al.includes("LAUNCH_HIDDEN.sleep ? []") && al.includes('"/sleep"'));
ok("F2: بطاقة النوم في المنبّهات باقية ومحروسة", read("src/components/alarm/list/AlarmsHeader.tsx").includes("!LAUNCH_HIDDEN.sleep"));
ok("F2: عند الإطلاق النوم ما زال مخفيًا (لا يتعارض مع القرار)", LAUNCH_HIDDEN.sleep === true);

process.exit(failed ? 1 : 0);
