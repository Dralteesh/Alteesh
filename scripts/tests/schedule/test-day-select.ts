/** npx --yes tsx scripts/tests/schedule/test-day-select.ts */
import { pickAppt } from "../../../src/lib/schedule/daySelect";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const a = (id: string, startTime: string, status = "scheduled") => ({ id, startTime, durationMin: 30, status });
const list = [a("1", "09:00", "done"), a("2", "10:00"), a("3", "11:00"), a("4", "12:00", "arrived")];

ok("قائمة فارغة", pickAppt([], null, true, 0) === undefined);
ok("المختار يدويًا يبقى", pickAppt(list, "3", true, 600)?.id === "3");
ok("من وصل أولًا", pickAppt(list, null, true, 600)?.id === "4");
ok("ثم أول مجدول لم ينتهِ", pickAppt(list.slice(0, 3), null, true, 10 * 60 + 45)?.id === "3");
ok("يوم آخر: أول موعد", pickAppt(list, null, false, 600)?.id === "1");
ok("مختار من يوم آخر يُهمل", pickAppt(list, "x", false, 600)?.id === "1");
if (failed) process.exit(1);
