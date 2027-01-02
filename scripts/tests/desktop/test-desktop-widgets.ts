/**
 * ودجت سطح المكتب لويندوز (البند 16): المواعيد التالية (منطق نقي) + حرّاس السلامة (للعرض فقط، القفل، النوافذ المستقلة).
 * npx --yes tsx scripts/tests/desktop/test-desktop-widgets.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { pickNextAppointments } from "../../../src/lib/schedule/widgetAppts";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const eq = (name: string, a: unknown, b: unknown) => {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (!same) console.log("   ", JSON.stringify(a), "≠", JSON.stringify(b));
  ok(name, same);
};
const read = (p: string) => readFileSync(p, "utf8");

// ── المواعيد التالية
const ps = [{ id: "p1", name: "سامر أحمد" }, { id: "p2", name: "ليلى خالد" }];
const ap = (id: string, patientId: string, date: string, startTime: string, status: any, durationMin = 30) => ({ id, patientId, date, startTime, status, durationMin });
const now = new Date(2026, 11, 18, 10, 42); // 18 كانون الأول 10:42
const list = [
  ap("a1", "p1", "2026-12-18", "09:00", "scheduled"), // انتهى (09:30)
  ap("a2", "p2", "2026-12-18", "12:15", "scheduled"),
  ap("a3", "p1", "2026-12-18", "10:30", "arrived", 30), // جارٍ (ينتهي 11:00)
  ap("a4", "p1", "2026-12-18", "13:00", "done"), // منتهٍ
  ap("a5", "p2", "2026-12-18", "14:00", "cancelled"),
  ap("a6", "p2", "2026-12-19", "09:00", "scheduled"), // الغد
  ap("a7", "zzz", "2026-12-18", "11:30", "scheduled"), // مريض محذوف
  ap("a8", "p1", "2026-12-18", "15:00", "no_show"),
  ap("a9", "p2", "2026-12-18", "16:00", "postponed"),
];
eq("اليوم فقط، غير المنتهية، بالترتيب (الجاري أولًا)", pickNextAppointments(list, ps, now).map((r) => r.id), ["a3", "a7", "a2"]);
eq("المريض المحذوف يظهر «مريض»", pickNextAppointments(list, ps, now).find((r) => r.id === "a7")?.name, "مريض");
eq("الحد الأعلى", pickNextAppointments(list, ps, now, 2).length, 2);
eq("حد صفر ← لا شيء", pickNextAppointments(list, ps, now, 0), []);
eq("لا مواعيد", pickNextAppointments([], ps, now), []);
eq("وقت فاسد يُتجاهل", pickNextAppointments([ap("x", "p1", "2026-12-18", "??", "scheduled")], ps, now), []);
eq("موعد بدأ وانتهى تمامًا الآن لا يظهر", pickNextAppointments([ap("y", "p1", "2026-12-18", "10:12", "scheduled", 30)], ps, now), []);

// ── main.js: للعرض فقط، القفل، نوافذ مستقلة
const main = read("desktop/main.js");
const pre = read("desktop/preload.js");
ok("الودجت تعامَل كنوافذ عرض (كتابتها مرفوضة)", /viewerIds\.add\(wcId\)[\s\S]{0,200}widgets\.set\(kind, v\)/.test(main));
ok("نافذة الودجت تحمل --planner-viewer و--planner-widget", main.includes('"--planner-viewer", `--planner-widget=${kind}`'));
ok("نوافذ الودجت تتلقى kv:changed", /\[\.\.\.viewers\.values\(\), \.\.\.widgets\.values\(\)\]/.test(main));
ok("الافتراضي «مقفل» حتى تبلّغ النافذة الرئيسية", /let appLocked = true;/.test(main));
ok("حالة القفل تُقبل من النافذة الرئيسية وحدها", /e\.sender\.id !== win\.webContents\.id\) return false/.test(main));
ok("إغلاق الرئيسية يعيد القفل ويُنهي البرنامج", /appLocked = true;[\s\S]{0,200}app\.quit\(\)/.test(main));
ok("ثلاثة ودجت مستقلة بموضع محفوظ لكل منها", ["clock", "prayer", "appts"].every((k) => main.includes(`${k}: { label:`)) && main.includes("cfg.widgets = { ...cfg.widgets, [kind]:"));
ok("موضع خارج الشاشات لا يُستعمل", main.includes("getAllDisplays()"));
ok("الودجت تظهر بلا أخذ التركيز وبلا شريط المهام", main.includes("showInactive()") && main.includes("skipTaskbar: true") && main.includes("transparent: true") && main.includes("frame: false"));
ok("قائمة Planner فيها خيار لكل ودجت", main.includes('label: "ودجت سطح المكتب"') && main.includes("setWidget(k, mi.checked)"));
ok("تُفتح المفعّلة عند التشغيل (وليس في اللقطات)", main.includes("if (!SHOT && !E2E) syncWidgets()"));
ok("لا تنقّل خارج التطبيق من الودجت", /widgets\.set\(kind, v\)[\s\S]{0,1500}will-navigate/.test(main));
ok("preload: الودجت للقراءة، والإبلاغ بالقفل عبر قناة واحدة", pre.includes('"widgets:locked"') && pre.includes("--planner-widget="));

// ── الواجهة
const layout = read("src/app/_layout.tsx");
const branch = layout.indexOf("if (isWidgetWindow())");
// قبل الجاهزية يوجد قفل للمتصفح وحده (لا يعمل مع جسر planner)، فيُفحص الترتيب بدءًا من فرع الودجت
const after = (tag: string) => layout.indexOf(tag, branch);
ok("_layout: فرع الودجت قبل الشريط والقفل والمزامنة", branch > 0 && ["<DesktopShell>", "<LockGate />", "<CloudSync />"].every((t) => after(t) > branch) && layout.indexOf("<DesktopShell>") > branch && layout.indexOf("<CloudSync />") > branch);
ok("_layout: قفل ما قبل الجاهزية للمتصفح فقط", layout.includes('Platform.OS !== "web" || !require("../web/idbStore").available()) return null;'));
ok("_layout: لا إعداد أول ولا ترحيل في نافذة الودجت", (layout.match(/isWidgetWindow\(\)/g) ?? []).length >= 4);
ok("شاشة الودجت موجودة وتسجَّل في المكدّس", existsSync("src/app/widget.tsx") && layout.includes('<Stack.Screen name="widget" />'));
ok("القفل يبلّغ الودجت", read("src/components/app/LockGate.web.tsx").includes("reportLocked(mode !== \"open\")"));
const w = read("src/components/widgets/DesktopWidgets.tsx");
ok("المواعيد مقفلة افتراضيًا وتُخفى مع القفل", w.includes("useState(true)") && w.includes("locked ? [] :") && w.includes("البرنامج مقفل"));
ok("الصلاة بنفس بطاقة الرئيسية", w.includes("<PrayerCard compact"));
for (const f of ["src/lib/desktop/desktopWindows.ts", "src/lib/desktop/desktopWindows.web.ts"]) {
  const t = read(f);
  ok(`${f}: كل الدوال موجودة`, ["isWidgetWindow", "widgetKind", "reportLocked", "getLockedNow", "onWidgetLocked"].every((n) => t.includes(n)));
}
ok("الهاتف: الودجت لا يعمل (النسخة غير web تعيد null/false)", /isWidgetWindow = \(\): boolean => false/.test(read("src/lib/desktop/desktopWindows.ts")));

console.log(failed ? `\n${failed} فحص فشل` : "\nكل فحوص الودجت نجحت");
process.exit(failed ? 1 : 0);
