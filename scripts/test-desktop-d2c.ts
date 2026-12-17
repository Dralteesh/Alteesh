/**
 * دفعة د2-ج (ويندوز): جداول بقية الشاشات + نافذة «عرض فقط» لملف المريض.
 * npx --yes tsx scripts/test-desktop-d2c.ts
 */
import { readFileSync } from "node:fs";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const read = (p: string) => readFileSync(p, "utf8");

// ===== الجداول =====
const T = "src/components/clinic/tables/";
for (const f of ["InvoicesTable", "LabTable", "ExpensesTable", "DebtorsTable", "FollowupTables", "InventoryTable", "NeedsTable", "SterilTable", "DrugsTable"]) {
  const s = read(`${T}${f}.tsx`);
  ok(`${f}: يستعمل DataTable وبلا DOM`, s.includes("<DataTable") && !/document\.|window\./.test(s));
}
const uses: [string, string, string][] = [
  ["src/app/clinic/invoices.tsx", "<InvoicesTable", "الفواتير (كلاسيكي)"],
  ["src/components/bento/screens/InvoicesBento.tsx", "<InvoicesTable", "الفواتير (bento)"],
  ["src/app/clinic/lab.tsx", "<LabTable", "المخبر (كلاسيكي)"],
  ["src/components/bento/screens/LabBento.tsx", "<LabTable", "المخبر (bento)"],
  ["src/app/clinic/expenses.tsx", "<ExpensesTable", "المصاريف (كلاسيكي)"],
  ["src/components/bento/screens/ExpensesBento.tsx", "<ExpensesTable", "المصاريف (bento)"],
  ["src/components/clinic/hub/MoneyTab.tsx", "<DebtorsTable", "المالية (كلاسيكي)"],
  ["src/components/bento/screens/MoneyTabBento.tsx", "<DebtorsTable", "المالية (bento)"],
  ["src/app/clinic/inventory.tsx", "<InventoryTable", "المخزون (كلاسيكي)"],
  ["src/components/bento/screens/InventoryBento.tsx", "<InventoryTable", "المخزون (bento)"],
  ["src/app/clinic/waitlist.tsx", "<NeedsTable", "يحتاجون موعدًا (كلاسيكي)"],
  ["src/components/bento/screens/WaitlistBento.tsx", "<NeedsTable", "يحتاجون موعدًا (bento)"],
  ["src/app/clinic/drugs.tsx", "<DrugsTable", "دليل الأدوية (الشكلان)"],
  ["src/app/clinic/sterilization.tsx", "<SterilTable", "التعقيم (كلاسيكي)"],
  ["src/components/bento/screens/SterilizationBento.tsx", "<SterilTable", "التعقيم (bento)"],
];
for (const [p, tag, name] of uses) {
  const s = read(p);
  ok(`${name}: الجدول مربوط ويُختار بـuseWideTable`, s.includes(tag) && s.includes("useWideTable"));
}
const fu = read("src/app/clinic/followups.tsx");
ok("المتابعة: الجداول الأربعة مربوطة", ["<RemindTable", "<RecallTable", "<DueTable", "<RulesTable"].every((t) => fu.includes(t)) && fu.includes("useWideTable"));
ok("الفواتير bento: تأكيد الحذف موحّد (Alert.alert لا يعمل على ويندوز)", read("src/components/bento/screens/InvoicesBento.tsx").includes("confirmAction(") && !read("src/components/bento/screens/InvoicesBento.tsx").includes('Alert.alert("حذف الفاتورة"'));
ok("useWideTable: ويب فقط وبعتبة الأدراج", /drawerMode\(Platform\.OS, width\)/.test(read("src/hooks/useWideTable.ts")));

// ===== نافذة العرض فقط =====
const main = read("desktop/main.js");
const preload = read("desktop/preload.js");
const blocked = /VIEWER_BLOCKED = new Set\(\[([^\]]*)\]/.exec(main)?.[1] ?? "";
for (const ch of ["kv:set", "kv:remove", "secret:set", "secret:delete", "notify:schedule", "window:openPatient"]) ok(`main.js: نافذة العرض ممنوعة من ${ch}`, blocked.includes(`"${ch}"`));
ok("main.js: الحجب يُطبَّق في handle قبل التنفيذ", /viewerIds\.has\(e\.sender\.id\) && VIEWER_BLOCKED\.has\(ch\)/.test(main));
ok("main.js: كتابة النافذة الرئيسية تُبلّغ نوافذ العرض", /handle\("kv:set"[\s\S]*notifyViewers\(k\)/.test(main) && /handle\("kv:remove"[\s\S]*notifyViewers\(k\)/.test(main));
ok("main.js: معرّف المريض يُتحقَّق منه قبل بناء الرابط", /PATIENT_ID_RE = \/\^\[A-Za-z0-9_-\]\{1,80\}\$\//.test(main) && main.includes("!PATIENT_ID_RE.test(id)"));
ok("main.js: نوافذ العرض تُغلق مع الرئيسية وتحت حدّ أقصى", main.includes("closeViewers();\n      win = null") && main.includes("viewers.size >= VIEWER_MAX"));
ok("main.js: نافذة العرض معزولة (sandbox + contextIsolation) وبعلم --planner-viewer", /additionalArguments: \["--planner-viewer"\]/.test(main) && main.split("sandbox: true").length >= 3);
ok("preload: علم viewer وonChange وwindows", preload.includes('"--planner-viewer"') && preload.includes("onChange") && preload.includes("window:openPatient") && preload.includes("planner:navigate"));
const PID = /^[A-Za-z0-9_-]{1,80}$/;
ok("معرّف المريض: يرفض المسارات والرموز", PID.test("p_123-abc") && !PID.test("../x") && !PID.test("a/b") && !PID.test("a b") && !PID.test("") && !PID.test("x".repeat(81)));

const shell = read("src/components/desktop/DesktopShell.web.tsx");
ok("الغلاف: نافذة العرض بلا شريط ولا إنشاء", shell.includes("const bare = viewer ||") && shell.includes("!viewer && canAccess(role, \"clinic_patients\"") && shell.includes("!viewer && canAccess(role, \"clinic_appointments\""));
ok("الغلاف: قفل الرئيسية يغلق نوافذ العرض (ولا تغلق نفسها وهي مقفلة عند البدء)", /if \(locked && !viewer\) void closeViewerWindows\(\)/.test(shell));
ok("الغلاف: لافتة «عرض فقط» وزر التعديل في الرئيسية", shell.includes("نافذة عرض فقط") && shell.includes("editInMainWindow"));
ok("_layout: لا مزامنة سحابية ولا AppSync في نافذة العرض", /isViewerWindow\(\) \? null : <AppSync \/>/.test(read("src/app/_layout.tsx")) && /isViewerWindow\(\) \? null : <CloudSync \/>/.test(read("src/app/_layout.tsx")));
ok("كل وحدة نوافذ/مزامنة لها نسخة ويب", ["desktopWindows", "viewerSync"].every((n) => read(`src/lib/${n}.ts`).length > 0 && read(`src/lib/${n}.web.ts`).length > 0));
const vs = read("src/lib/viewerSync.web.ts");
const names = ["useClinic", "useExtras", "useSettings", "usePatientPhotos", "useDocs"];
ok("viewerSync: يعيد تحميل متاجر العيادة", names.every((n) => vs.includes(n)) && vs.includes("persist.rehydrate()"));
// اسم الحفظ في كل متجر يساوي مفتاح kv الذي يبلّغ به main.js (ثابت STORAGE_KEYS أو نص مباشر)
const keys = read("src/lib/storage.ts");
const keyOf = (n: string) => {
  const src = read(`src/store/${n}.ts`);
  const lit = /name: "(dp\.[A-Za-z0-9.]+)"/.exec(src)?.[1];
  if (lit) return lit;
  const k = /name: STORAGE_KEYS\.(\w+)/.exec(src)?.[1];
  return k ? new RegExp(`${k}: "(dp\\.[A-Za-z0-9.]+)"`).exec(keys)?.[1] : undefined;
};
for (const n of names) ok(`${n}: له مفتاح حفظ dp.* (${keyOf(n)})`, !!keyOf(n));

// ===== الهاتف: وحدة النوافذ بلا DOM =====
ok("desktopWindows.ts (الهاتف) بلا DOM ولا globalThis", !/document\.|window\.|globalThis/.test(read("src/lib/desktopWindows.ts")));

if (failed) process.exit(1);
console.log("\nكل الفحوص نجحت");
