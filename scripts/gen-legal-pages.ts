// يولّد صفحتي الخصوصية والشروط العامتين من src/lib/account/legal.ts (مصدر واحد للنص): npx --yes tsx scripts/gen-legal-pages.ts
// الاختبار test-g1g2.ts يتحقق أن الملفين المنشورين مطابقان للنص، فلا يتباعد نص التطبيق عن نص الصفحة.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { legalPageHtml } from "../src/lib/account/legalPage";
import { PRIVACY, TERMS } from "../src/lib/account/legal";

const dir = join(__dirname, "..", "public-page");
writeFileSync(join(dir, "privacy.html"), legalPageHtml("سياسة الخصوصية", PRIVACY));
writeFileSync(join(dir, "terms.html"), legalPageHtml("شروط الاستخدام", TERMS));
console.log("تم: public-page/privacy.html و terms.html");
