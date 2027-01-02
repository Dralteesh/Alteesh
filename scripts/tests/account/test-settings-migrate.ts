/** npx --yes tsx scripts/tests/account/test-settings-migrate.ts  (A7 + A5) */
import { migrateSettings } from "../../../src/lib/data/settingsMigrate";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

const a = migrateSettings({ clinicUi: "classic", currency: "$" }) as Record<string, unknown>;
ok("clinicUi المحفوظ «classic» يُرحَّل إلى «bento»", a.clinicUi === "bento");
ok("بقية الإعدادات لا تتغيّر", a.currency === "$");
ok("«bento» يبقى كما هو", (migrateSettings({ clinicUi: "bento" }) as Record<string, unknown>).clinicUi === "bento");
ok("بلا clinicUi لا يُضاف حقل (يأخذ الافتراضي bento من الإعدادات)", !("clinicUi" in migrateSettings({ currency: "ل.س" })));
const b = migrateSettings({ uiMode: "planner", uiFallback: true, clinicUi: "classic" }) as Record<string, unknown>;
ok("uiMode وuiFallback القديمان يسقطان", !("uiMode" in b) && !("uiFallback" in b));
ok("نسخة قديمة فيها planner تُقرأ بلا خطأ", b.clinicUi === "bento");
ok("null وundefined يرجعان كائنًا فارغًا", Object.keys(migrateSettings(null)).length === 0 && Object.keys(migrateSettings(undefined)).length === 0);
const input = { clinicUi: "classic" };
migrateSettings(input);
ok("لا يعدّل الكائن الأصلي", input.clinicUi === "classic");

if (failed) process.exit(1);
console.log("\nكل فحوص ترحيل الإعدادات نجحت");
