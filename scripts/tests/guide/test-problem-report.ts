/** «أبلغ عن مشكلة»: npx --yes tsx scripts/tests/guide/test-problem-report.ts — منطق نقي. */
import { PROBLEM_KINDS, PROBLEM_KIND_LABEL, PROBLEM_MAX_LEN, buildProblemReport, canSendProblem, isProblemKind, normalizeProblemText } from "../../../src/lib/guide/problemReport";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import { readFileSync } from "fs";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

ok("نص قصير جدًا مرفوض", !canSendProblem("  ab "));
ok("نص كافٍ مقبول", canSendProblem("الزر لا يعمل"));
ok("يقصّ الطول الأقصى", normalizeProblemText("x".repeat(PROBLEM_MAX_LEN + 50)).length === PROBLEM_MAX_LEN);
ok("يوحّد الأسطر", !normalizeProblemText("a\r\nb").includes("\r"));
ok("كل نوع له تسمية", PROBLEM_KINDS.every((k) => !!PROBLEM_KIND_LABEL[k]));
ok("isProblemKind", isProblemKind("money") && !isProblemKind("x") && !isProblemKind(3));

const r = buildProblemReport({ kind: "money", text: "المبلغ خطأ", appVersion: "1.0.0", platform: "android", osVersion: "14", at: "2026-12-21T10:00:00.000Z" });
ok("يحوي النوع والوصف", r.includes(PROBLEM_KIND_LABEL.money) && r.includes("المبلغ خطأ"));
ok("يحوي الإصدار والجهاز والوقت", r.includes("1.0.0") && r.includes("android 14") && r.includes("2026-12-21T10:00:00.000Z"));
ok("يذكر عدم إرفاق بيانات مرضى", r.includes("لم تُرفق أي بيانات مرضى"));
const r2 = buildProblemReport({ kind: "zzz" as never, text: "وصف طويل كفاية", at: "t" });
ok("نوع غير معروف ← آخر، وجهاز غير معروف", r2.includes(PROBLEM_KIND_LABEL.other) && r2.includes("الإصدار: غير معروف") && r2.includes("الجهاز: غير معروف"));

const g = GUIDE_ITEMS.find((i) => i.id === "report-problem");
ok("بند الدليل موجود ويفتح الشاشة", !!g && g.href === "/report-problem");
ok("الشاشة موجودة", readFileSync("src/app/report-problem.tsx", "utf8").includes("buildProblemReport"));
ok("رابط في الإعدادات", readFileSync("src/app/settings.tsx", "utf8").includes('href="/report-problem"'));
ok("رابط في البحث", readFileSync("src/lib/guide/features.ts", "utf8").includes('href: "/report-problem"'));
ok("لا إرسال تلقائي (لا fetch/supabase في الشاشة)", !/fetch\(|supabase/.test(readFileSync("src/app/report-problem.tsx", "utf8")));

if (failed) { console.log(`\nفشل ${failed}`); process.exit(1); }
console.log("\nكلها نجحت");
