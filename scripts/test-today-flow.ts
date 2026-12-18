/**
 * حارس «اليوم الموحّد»: npx --yes tsx scripts/test-today-flow.ts
 * شاشة /clinic/today وتبويب «اليوم» في العيادة يجب أن يعرضا التدفّق نفسه (TodayFlow)، فلا يعود لليوم بابان بمنطقين.
 */
import { readFileSync } from "node:fs";

let fails = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) console.log("✓", name);
  else {
    console.error("✗", name);
    fails++;
  }
};
const read = (p: string) => readFileSync(p, "utf8");

const flow = read("src/components/clinic/TodayFlow.tsx");
const screen = read("src/app/clinic/today.tsx");
const tab = read("src/components/clinic/hub/DayTab.tsx");

ok("TodayFlow يُصدِّر المكوّن والملخّص", /export function TodayFlow\(/.test(flow) && /export function useTodaySummary\(/.test(flow));
ok("شاشة اليوم تعرض TodayFlow ولا تكرر المنطق", /<TodayFlow \/>/.test(screen) && !/startAppt|addPayment|visitNeedsSheet/.test(screen));
ok("شاشة اليوم تفحص الصلاحية (can) لحارس الشاشات", /can\(/.test(screen));
ok("تبويب اليوم يعرض TodayFlow عند date === today", /const flow = date === today/.test(tab) && /\{flow \? <TodayFlow \/> : null\}/.test(tab));
ok("تبويب اليوم يعرض TodayFlow في الواجهتين (bento وكلاسيكي)", (tab.match(/<TodayFlow \/>/g) ?? []).length === 2);
ok("بقية الأيام تعرض البطاقات القديمة (cards = dayAppts)", /flow \? dayAppts\.filter/.test(tab) && /: dayAppts;/.test(tab));
ok("شريط المال يظهر لمن يرى المال فقط", /seesMoney && list\.length > 0 &&/.test(flow));
ok("شريط المال له نسخة bento ونسخة كلاسيكية", /list\.length > 0 && bento/.test(flow) && /list\.length > 0 && !bento/.test(flow));
ok("شريط المال يحترم وضع الخصوصية", /fmtMoneyP\(collectedToday/.test(flow) && /useHideMoney\(\)/.test(flow));
ok("«كل المالية» يفتح تبويب المال", /params: \{ tab: "money" \}/.test(flow));
ok("«تأجيل» داخل قائمة ⋯ ومعه «تراجع»", /postponeAppt/.test(flow) && /setApptStatusWithUndo\(a\.id, "postponed"/.test(flow));

if (fails) {
  console.error(`\nفشل ${fails} فحصًا`);
  process.exit(1);
}
console.log("\nكل فحوص اليوم الموحّد نجحت");
