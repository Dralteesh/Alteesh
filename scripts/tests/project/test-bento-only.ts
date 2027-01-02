/** npx --yes tsx scripts/tests/project/test-bento-only.ts — العيادة Bento فقط */
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(f, "utf8");
let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

const hook = read("src/hooks/ui/useBento.ts");
const store = read("src/store/settings/useSettings.ts");
const screen = read("src/app/clinic/settings.tsx");

ok("useBento لا يقرأ clinicUi", !hook.includes("clinicUi") && !hook.includes("useSettings"));
ok("الافتراضي bento", /clinicUi: "bento",/.test(store));
ok("دمج التخزين يستدعي الترحيل", /merge:[\s\S]{0,200}migrateSettings\(persisted/.test(store));
ok("لا مبدّل في إعدادات العيادة", !screen.includes('"classic"') && !screen.includes("كلاسيكي") && !screen.includes("بطاقات Bento"));

const body = hook.slice(hook.indexOf("function isClinicPath"), hook.indexOf("export const BentoContext"));
const paths = [...body.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
ok("Bento محصور في مسارات العيادة", paths.join(",") === "/clinic,/clinic/,/clinic-members");

if (failed) process.exit(1);
console.log("\nكلها نجحت");
