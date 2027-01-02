// الخصوصية والشروط موجودة ومرتبطة (B14): npx --yes tsx scripts/tests/account/test-legal.ts
import { readFileSync } from "fs";
import { PRIVACY, TERMS } from "../../../src/lib/account/legal";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const src = (f: string) => readFileSync(`${__dirname}/../../../src/${f}`, "utf8");

ok("الأقسام غير فارغة", [...PRIVACY, ...TERMS].every((s) => s.title && s.body.length > 10));
ok("الشاشتان تعرضان النص", src("app/privacy.tsx").includes("sections={PRIVACY}") && src("app/terms.tsx").includes("sections={TERMS}"));
ok("الإعدادات تربطهما", src("app/settings.tsx").includes('href="/privacy"') && src("app/settings.tsx").includes('href="/terms"'));
ok("أول تشغيل يربط الخصوصية", src("components/onboarding/AccountStep.tsx").includes('"/privacy"'));
process.exit(failed ? 1 : 0);
