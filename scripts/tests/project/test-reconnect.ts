/** npx --yes tsx scripts/tests/project/test-reconnect.ts — الميزات المعاد ربطها لها مدخل */
import { readFileSync } from "node:fs";
const has = (f: string, s: string) => readFileSync(`src/components/${f}`, "utf8").includes(s);
const checks: [string, string][] = [
  ["clinic/plan/PlanCard.tsx", "<PlanConsentSheet"],
  ["clinic/plan/PlanPaySheet.tsx", "payBlockReason(planId)"],
  ["clinic/money/EditMoneySheet.tsx", "<PaymentReceipt"],
  ["clinic/money/ReportExtras.tsx", "<CurrencyCards"],
  ["clinic/money/ReportExtras.tsx", "<PlanStatusCard"],
];
const bad = checks.filter(([f, s]) => !has(f, s));
for (const [f, s] of checks) console.log(`${has(f, s) ? "✓" : "✗"} ${f}: ${s}`);
if (bad.length) process.exit(1);
