/** B08: كل طريق يجعل الموعد «تم» يمرّ بورقة الإنهاء. npx --yes tsx scripts/test-finish-path.ts */
import { readFileSync } from "fs";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const read = (p: string) => readFileSync(`${__dirname}/../src/${p}`, "utf8");

ok("«اليوم»: الإنهاء يسأل عن الورقة", read("components/clinic/TodayFlow.tsx").includes("if (visitNeedsSheet(a)) setVisitFor(id);"));
const day = read("components/clinic/hub/DayTab.tsx");
ok("يوم آخر وأعمدة ويندوز: زرّا «تم» محروسان", day.split('=== "done" && a.status !== "done" && visitNeedsSheet(a)').length === 3 && day.includes("onToggle={toggle}"));
const form = read("app/clinic/appointment-form.tsx");
ok("تعديل الموعد: لا «تم» قبل تأكيد الورقة", form.includes("status: finishing ? existing.status : status") && form.includes("<VisitSheet apptId={finishing?.id || null}"));
ok("D1: الورقة لكل زيارة لم تُنهَ، لا للمرتبطة بخطة فقط", read("components/clinic/VisitSheet.tsx").includes("return !a.visitDone && useClinic.getState().patients.some"));
ok("D9: إلغاء تعاون الطفل في ورقة الإنهاء يُحفظ", read("components/clinic/VisitSheet.tsx").includes("if (kid && (coop || appt.extra?.pedo?.coop)) {"));
if (failed) process.exit(1);
