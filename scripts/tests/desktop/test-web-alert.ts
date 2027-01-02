/** npx --yes tsx scripts/tests/desktop/test-web-alert.ts */
import { createRequire } from "node:module";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const { createAlert, text } = createRequire(import.meta.url)("../../../src/web/alertCore.js");

function make(confirmAnswers: boolean[] = []) {
  const log: string[] = [];
  const q = [...confirmAnswers];
  const alert = createAlert({
    alert: (m: string) => void log.push(`alert:${m}`),
    confirm: (m: string) => (log.push(`confirm:${m}`), q.length ? q.shift()! : false),
  });
  return { alert, log };
}
const btn = (name: string, log: string[], style?: string) => ({ text: name, style, onPress: () => void log.push(`press:${name}`) });

ok("النص: العنوان والرسالة يفصل بينهما سطر فارغ", text("ع", "م") === "ع\n\nم");
ok("النص: رسالة غائبة أو فارغة لا تترك أسطرًا زائدة", text("ع") === "ع" && text("ع", "  ") === "ع");

{
  const { alert, log } = make();
  alert("خطأ", "تعذّر الحفظ");
  ok("بلا أزرار: رسالة فقط", log.length === 1 && log[0] === "alert:خطأ\n\nتعذّر الحفظ");
}
{
  const { alert, log } = make();
  alert("تم", "حُفظ", [btn("حسنًا", log)]);
  ok("زر واحد: رسالة ثم onPress", log[0].startsWith("alert:") && log[1] === "press:حسنًا" && log.length === 2);
}
{
  const { alert, log } = make([true]);
  alert("حذف", "متأكد؟", [{ text: "إلغاء", style: "cancel", onPress: () => void log.push("press:إلغاء") }, btn("حذف", log, "destructive")]);
  ok("زران وموافقة: ينفَّذ زر الإجراء لا الإلغاء", log.at(-1) === "press:حذف" && !log.includes("press:إلغاء"));
}
{
  const { alert, log } = make([false]);
  alert("حذف", "متأكد؟", [{ text: "إلغاء", style: "cancel", onPress: () => void log.push("press:إلغاء") }, btn("حذف", log, "destructive")]);
  ok("زران ورفض: ينفَّذ زر الإلغاء فقط (وليس الحذف)", log.at(-1) === "press:إلغاء" && !log.includes("press:حذف"));
}
{
  const { alert, log } = make([false]);
  alert("حذف", "متأكد؟", [btn("إلغاء", log, "cancel"), btn("حذف", log, "destructive")]);
  ok("زر إلغاء بلا onPress لا ينهار", log.length === 2 && log[1] === "press:إلغاء");
}
{
  const { alert, log } = make([false]);
  alert("حذف", "متأكد؟", [{ text: "إلغاء", style: "cancel" }, btn("حذف", log, "destructive")]);
  ok("رفض مع إلغاء بلا onPress: لا شيء يُنفَّذ", !log.some((l) => l.startsWith("press:")));
}
{
  const { alert, log } = make([true]);
  alert("خيار", "اختر", [btn("لا", log), btn("نعم", log)]);
  ok("زران بلا style=cancel: الأخير إجراء والأول إلغاء", log.at(-1) === "press:نعم");
}
{
  const { alert, log } = make([false]);
  alert("خيار", "اختر", [btn("لا", log), btn("نعم", log)]);
  ok("…والرفض ينفّذ الأول", log.at(-1) === "press:لا");
}
{
  const { alert, log } = make([false, true]);
  alert("ثلاثة", "اختر", [btn("أ", log), btn("ب", log), btn("إلغاء", log, "cancel")]);
  ok("ثلاثة أزرار: يُسأل عن كل إجراء بالترتيب وتُنفَّذ أول موافقة", log.filter((l) => l.startsWith("confirm:")).length === 2 && log.at(-1) === "press:ب");
}
{
  const { alert, log } = make([false, false]);
  alert("ثلاثة", "اختر", [btn("أ", log), btn("ب", log), btn("إلغاء", log, "cancel")]);
  ok("ثلاثة أزرار ورفض الكل: ينفَّذ الإلغاء", log.at(-1) === "press:إلغاء");
}
{
  const a = createAlert({});
  let threw = false;
  try { a("ع", "م", [{ text: "x" }, { text: "y" }]); a("ع"); } catch { threw = true; }
  ok("بيئة بلا alert/confirm لا تنهار (ولا تنفّذ إجراء مدمّرًا)", !threw);
}
{
  const log: string[] = [];
  const a = createAlert({});
  a("حذف", "؟", [btn("إلغاء", log, "cancel"), btn("حذف", log, "destructive")]);
  ok("بلا confirm: يُعدّ رفضًا (لا حذف تلقائي)", !log.includes("press:حذف"));
}
{
  const { alert } = make();
  let threw = false;
  try { alert("ع", "م", [null as any, undefined as any]); } catch { threw = true; }
  ok("أزرار فارغة (null) تُتجاهل", !threw);
}

if (failed) {
  console.log(`\nفشل ${failed}`);
  process.exit(1);
}
console.log("\nكل اختبارات بديل Alert للويب نجحت");
