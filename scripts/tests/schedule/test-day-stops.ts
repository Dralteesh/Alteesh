// فراغات الخط الزمني: npx --yes tsx scripts/tests/schedule/test-day-stops.ts
import { stopsFor } from "../../../src/lib/schedule/dayStops";

let failed = 0;
const gaps = (items: [string, string, string][]) =>
  stopsFor(items.map(([source, startTime, endTime]) => ({ source, startTime, endTime }) as any), 120)
    .filter((p) => !p.it)
    .map((p) => [p.s / 60, p.e / 60]);
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}`);
};

eq("موعد طويل يشغل وقته: لا فراغ فوقه", gaps([["appointment", "14:00", "15:00"], ["appointment", "15:00", "17:00"], ["appointment", "17:00", "18:00"]]), []);
eq("الفراغ يبدأ من نهاية الموعد الطويل", gaps([["appointment", "09:00", "12:00"], ["appointment", "14:00", "15:00"]]), [[12, 14]]);
eq("الدوام الطويل خلفية لا تُحسب", gaps([["appointment", "09:00", "10:00"], ["event", "09:00", "17:00"], ["appointment", "12:00", "13:00"]]), [[10, 12]]);

console.log(failed ? `\n${failed} إخفاق` : "\nكل الاختبارات نجحت");
process.exit(failed ? 1 : 0);
