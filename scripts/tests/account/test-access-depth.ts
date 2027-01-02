// F2/F4: مداخل الوصول وعمق ≤ 3 وخريطة بلا ⚠: npx --yes tsx scripts/tests/account/test-access-depth.ts
import { readFileSync } from "node:fs";
import { PATH_TABLE } from "../../../src/lib/account/permissions";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(p, "utf8");

const map = read("docs/launch/1-FEATURE-MAP-AR.md");
ok("F4: لا علامة ⚠ في أي صف جدول بالخريطة", !map.split("\n").some((l) => l.startsWith("|") && l.includes("⚠")));

const home = read("src/app/(tabs)/index.tsx");
ok("F4: زر البحث ظاهر في ترويسة الرئيسية بجانب الإعدادات", home.includes("<SearchButton />") && home.includes("<SettingsButton />"));
ok("F4: زر البحث يفتح /search", /push\("\/search"/.test(read("src/components/ui/SearchButton.tsx")));
for (const r of ["/qibla", "/quran", "/prayer-stats"]) ok(`F4: قائمة الصلاة المطوّلة تفتح ${r} مباشرة`, home.includes(`router.push("${r}"`));

const tools = read("src/components/clinic/tools/ClinicToolsSheet.tsx");
ok("F4: كتالوج التشخيصات في أدوات العيادة", tools.includes('path: "/clinic/diagnosis-catalog"'));
ok("F4: قوالب واتساب في أدوات العيادة", tools.includes('path: "/wa-templates"'));
ok("F4: كتالوج التشخيصات محروس بصلاحية المرضى مثل التشخيص", PATH_TABLE["/clinic/diagnosis-catalog"] === PATH_TABLE["/clinic/diagnosis"]);

// F2 (النوم): حُذف مع قسم النوم والمنبّهات.

process.exit(failed ? 1 : 0);
