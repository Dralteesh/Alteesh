/** D2: الشاشات الأربع تعرض التبويبات وتحتفظ بحارسها. npx --yes tsx scripts/test-reports-tabs.ts */
import { readFileSync } from "fs";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(`${__dirname}/../src/${p}`, "utf8");
const tabs = read("components/clinic/reports/ReportsTabs.tsx");

for (const [tab, file, bento, table] of [
  ["reports", "reports", "Reports", "clinic_payments"],
  ["profit", "profit", "Profit", "@analytics"],
  ["insights", "insights", "Insights", "@analytics"],
  ["close", "daily-close", "DailyClose", "clinic_payments"],
]) {
  const screen = read(`app/clinic/${file}.tsx`);
  const tag = `<ReportsTabs active="${tab}" />`;
  ok(`${tab}: تبويبات في الواجهتين`, screen.includes(tag) && read(`components/bento/screens/${bento}Bento.tsx`).includes(tag));
  ok(`${tab}: الحارس باقٍ ومطابق للتبويب`, screen.includes(`, "${table}");`) && tabs.includes(`href: "/clinic/${file}", table: "${table}"`));
}
ok("التبويب بلا صلاحية يُخفى", tabs.includes("TABS.filter((t) => can(t.table))"));
if (failed) process.exit(1);
