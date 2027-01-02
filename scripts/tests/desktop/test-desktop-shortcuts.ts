/**
 * اختصارات ويندوز والشريط الجانبي ولوحة الأوامر (منطق نقي) + حرّاس المصدر.
 * npx --yes tsx scripts/tests/desktop/test-desktop-shortcuts.ts
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  GLOBAL_SHORTCUTS, MORE_SCREENS, PALETTE_PATIENT_LIMIT, PINNED, SETTINGS, SIDEBAR,
  activeNavId, buildPalette, codeToKey, eventToSpec, findGlobal, findScreenShortcut, flattenPalette,
  getScreenShortcuts, hasCtrlOrAlt, navAllowed, registerScreenShortcuts, screenEntries,
  recentEntries, PALETTE_RECENT_LIMIT,
} from "../../../src/lib/desktop/desktopNav";
import type { PaletteRecent } from "../../../src/lib/desktop/desktopNav";
import { createSignal } from "../../../src/lib/desktop/desktopSignals";
import { scrollToReveal, shownFor, stepIndex } from "../../../src/lib/desktop/listNav";
import { PATH_TABLE } from "../../../src/lib/account/permissions";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const eq = (name: string, got: unknown, want: unknown) => {
  const same = JSON.stringify(got) === JSON.stringify(want);
  if (!same) failed++;
  console.log(`${same ? "✓" : "✗"} ${name}${same ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const read = (p: string) => readFileSync(p, "utf8");
const ev = (code: string, m: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({
  code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m,
});

// ── الاختصارات العامة
const allSpecs = GLOBAL_SHORTCUTS.flatMap((d) => [d.spec, ...(d.alt ?? [])]);
ok("كل الاختصارات فريدة", new Set(allSpecs).size === allSpecs.length);
ok("لا Alt في أي اختصار عام (Alt وحدها تفتح قائمة Planner)", !allSpecs.some((s) => /(^|\+)Alt\+/.test(s)));
ok("كل اختصار عام يبدأ بـCtrl أو هو F1", allSpecs.every((s) => s.startsWith("Ctrl+") || s === "F1"));
eq("Ctrl+1…9 تطابق أول تسعة عناصر في الشريط بالترتيب",
  GLOBAL_SHORTCUTS.filter((d) => /^nav:/.test(d.id) && /^Ctrl\+[1-9]$/.test(d.spec)).map((d) => [d.spec, d.id.slice(4)]),
  SIDEBAR.slice(0, 9).map((n, i) => [`Ctrl+${i + 1}`, n.id]));
eq("الإعدادات Ctrl+,", findGlobal("Ctrl+,")?.id, "nav:settings");
eq("Ctrl+/ و F1 كلاهما يعرض الاختصارات", [findGlobal("Ctrl+/")?.id, findGlobal("F1")?.id], ["help", "help"]);
ok("عناصر الشريط ≤ 9 (لكل واحد رقم)", SIDEBAR.length <= 9);

// ── المطابقة بمفتاح الجهاز (الكيبورد العربي)
eq("Ctrl+K بالكيبورد العربي (الحرف ل لكن الرمز KeyK)", eventToSpec(ev("KeyK", { ctrlKey: true })), "Ctrl+K");
eq("Ctrl+1 من الأرقام العلوية ومن لوحة الأرقام", [eventToSpec(ev("Digit1", { ctrlKey: true })), eventToSpec(ev("Numpad1", { ctrlKey: true }))], ["Ctrl+1", "Ctrl+1"]);
eq("Ctrl+Shift+N", eventToSpec(ev("KeyN", { ctrlKey: true, shiftKey: true })), "Ctrl+Shift+N");
eq("Cmd يُعامَل كـCtrl", eventToSpec(ev("KeyL", { metaKey: true })), "Ctrl+L");
eq("رموز الترقيم: , / [", [codeToKey("Comma"), codeToKey("Slash"), codeToKey("BracketLeft")], [",", "/", "["]);
eq("Esc والأسهم وEnter", [codeToKey("Escape"), codeToKey("ArrowRight"), codeToKey("ArrowLeft"), codeToKey("NumpadEnter")], ["Esc", "Right", "Left", "Enter"]);
eq("Alt+K يبقى Alt (ويُرفض في السجل)", eventToSpec(ev("KeyK", { altKey: true })), "Alt+K");
eq("مفتاح تعديل وحده ← null", [eventToSpec(ev("ShiftLeft", { shiftKey: true })), eventToSpec(ev("ControlLeft", { ctrlKey: true }))], [null, null]);
eq("F1 بلا تعديل", eventToSpec(ev("F1")), "F1");
ok("hasCtrlOrAlt", hasCtrlOrAlt("Ctrl+K") && !hasCtrlOrAlt("T") && !hasCtrlOrAlt("Right"));

// ── سجل اختصارات الشاشة
const ran: string[] = [];
const off1 = registerScreenShortcuts([
  { spec: "T", label: "اليوم", run: () => ran.push("T1") },
  { spec: "Ctrl+K", label: "تجاوز", run: () => ran.push("K") },
  { spec: "Alt+X", label: "Alt", run: () => ran.push("X") },
]);
ok("اختصار الشاشة يُسجَّل", findScreenShortcut("T") !== undefined);
ok("الشاشة لا تتجاوز اختصارًا عامًّا", findScreenShortcut("Ctrl+K") === undefined);
ok("الشاشة لا تسجّل Alt", findScreenShortcut("Alt+X") === undefined);
const off2 = registerScreenShortcuts([{ spec: "T", label: "اليوم (فوق)", run: () => ran.push("T2") }]);
findScreenShortcut("T")?.run();
eq("آخر شاشة مسجَّلة هي الأعلى", ran, ["T2"]);
off2();
findScreenShortcut("T")?.run();
eq("بعد سحبها تعود السابقة", ran, ["T2", "T1"]);
off1();
eq("بعد السحب لا بقايا", getScreenShortcuts().length, 0);

// ── الصلاحيات
const ids = (r: Parameters<typeof navAllowed>[1]) => SIDEBAR.filter((n) => navAllowed(n, r)).map((n) => n.id);
eq("وضع محلي (بلا دور): كل الشريط", ids(null), SIDEBAR.map((n) => n.id));
ok("المساعد لا يرى المالية ولا الفواتير ولا التقارير", !["money", "invoices", "reports"].some((x) => ids("assistant").includes(x)));
ok("المساعد يرى اليوم والمرضى والمخبر", ["today", "patients", "lab"].every((x) => ids("assistant").includes(x)));
ok("السكرتير يرى المالية والفواتير", ["money", "invoices"].every((x) => ids("secretary").includes(x)));
ok("الإحصاءات والربح للمالك والطبيب فقط", ["insights", "profit"].every((id) => {
  const hasIn = (r: "owner" | "doctor" | "secretary" | "assistant") => screenEntries(r).some((e) => e.key === `screen:${id}`);
  return hasIn("owner") && hasIn("doctor") && !hasIn("secretary") && !hasIn("assistant");
}));
ok("الإعدادات تظهر للمالك", navAllowed(SETTINGS, "owner"));

// ── لوحة الأوامر
const ps = [
  { id: "1", name: "أحمد علي", phone: "0791234567", status: "active" },
  { id: "2", name: "احمد خالد", status: "finished" },
  { id: "3", name: "سارة أحمد", status: "active", fileNumber: "A-77" },
  { id: "4", name: "منى", phone: "0780000000", status: "active" },
];
const titles = (q: string, role: Parameters<typeof navAllowed>[1] = null, patients = ps) => buildPalette(q, { role, patients }).map((s) => s.title);
eq("بلا استعلام: أوامر وشاشات فقط، ولا أسماء مرضى", titles(""), ["أوامر", "الشاشات"]);
ok("بلا استعلام لا يظهر مريض", !flattenPalette(buildPalette("", { role: null, patients: ps })).some((e) => e.kind === "patient"));
{
  const s = buildPalette("احمد", { role: null, patients: ps });
  const pat = s.find((x) => x.title === "المرضى")?.entries ?? [];
  eq("«احمد» تجد أحمد (الهمزة) وتضع النشط قبل المنتهي", pat.map((e) => e.label), ["أحمد علي", "سارة أحمد", "احمد خالد"]);
  eq("مسار المريض: يُفتح في الشاشة المقسومة", [pat[0]?.href, pat[0]?.params], ["/clinic/patients", { id: "1" }]);
}
eq("البحث بالهاتف", buildPalette("791 234", { role: null, patients: ps }).find((x) => x.title === "المرضى")?.entries.map((e) => e.key), ["patient:1"]);
eq("البحث برقم الملف", buildPalette("a-77", { role: null, patients: ps }).find((x) => x.title === "المرضى")?.entries.map((e) => e.label), ["سارة أحمد"]);
ok("«موعد» تجد أمر الموعد الجديد وشاشة المواعيد",
  (() => { const f = flattenPalette(buildPalette("موعد", { role: null, patients: [] })); return f.some((e) => e.action === "new-appt") && f.some((e) => e.key === "screen:appts"); })());
ok("«احجز» (كلمة مفتاحية) تجد الموعد الجديد", flattenPalette(buildPalette("إحجز", { role: null, patients: [] })).some((e) => e.action === "new-appt"));
ok("«المخبر» تجد شاشة المخبر أولًا", flattenPalette(buildPalette("المخبر", { role: null, patients: [] }))[0]?.key === "screen:lab");
ok("كل الكلمات لازمة: «مريض زرافة» لا نتيجة", buildPalette("مريض زرافة", { role: null, patients: [] }).length === 0);
eq("استعلام بلا مطابقة", buildPalette("ططططط", { role: null, patients: ps }), []);
{
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, name: `سامر ${i}`, status: "active" }));
  eq("المرضى محدودون بثمانية", buildPalette("سامر", { role: null, patients: many }).find((x) => x.title === "المرضى")?.entries.length, PALETTE_PATIENT_LIMIT);
}
ok("المساعد لا يرى أمر «مريض جديد» (قراءة فقط)", !flattenPalette(buildPalette("", { role: "assistant", patients: [] })).some((e) => e.action === "new-patient"));
ok("المساعد لا يجد شاشة المالية في اللوحة", !flattenPalette(buildPalette("المالية", { role: "assistant", patients: [] })).some((e) => e.key === "screen:money"));
ok("الأوامر العامة (قفل/اختصارات) متاحة لكل دور", ["lock", "help"].every((a) => flattenPalette(buildPalette("", { role: "assistant", patients: [] })).some((e) => e.action === a)));
ok("كل عنصر شاشة في اللوحة يعرض اختصاره إن كان له", screenEntries(null).find((e) => e.key === "screen:today")?.spec === "Ctrl+1");

// ── العنصر النشط
eq("لوحة العيادة حسب التبويب", [activeNavId("/clinic", "day"), activeNavId("/clinic", "patients"), activeNavId("/clinic", "money")], ["appts", "patients", "money"]);
eq("ملف المريض ونموذجه وشاشة المرضى ← المرضى", [activeNavId("/clinic/patient/abc", "day"), activeNavId("/clinic/patient-form", "day"), activeNavId("/clinic/patients", "day")], ["patients", "patients", "patients"]);
eq("نموذج الموعد ← المواعيد", activeNavId("/clinic/appointment-form", "money"), "appts");
eq("شاشات مباشرة", [activeNavId("/clinic/today", "day"), activeNavId("/clinic/waitlist", "day"), activeNavId("/clinic/settings", "day"), activeNavId("/clinic/invoices/", "day")], ["today", "needs", "settings", "invoices"]);
eq("الرئيسية والصلاة مثبّتتان ← نشطتان، والمجهول ← لا شيء", [activeNavId("/", "day"), activeNavId("/prayer", "day"), activeNavId("/clinic/nope", "day")], ["home", "prayer", null]);
ok("المثبّتتان بلا اختصار رقمي ولا تُحسبان في حد التسعة", PINNED.length === 2 && !GLOBAL_SHORTCUTS.some((d) => d.id === "nav:home" || d.id === "nav:prayer"));
ok("المثبّتتان في لوحة الأوامر", ["screen:home", "screen:prayer"].every((k) => screenEntries(null).some((e) => e.key === k)));
ok("المثبّتتان لهما ملف شاشة ومعرّفاتهما فريدة", existsSync("src/app/(tabs)/index.tsx") && existsSync("src/app/(tabs)/prayer.tsx") && new Set([...PINNED, ...SIDEBAR, SETTINGS, ...MORE_SCREENS].map((n) => n.id)).size === PINNED.length + SIDEBAR.length + 1 + MORE_SCREENS.length);
ok("«الصلاة» في اللوحة تجد المثبّتة", flattenPalette(buildPalette("الصلاة", { role: null, patients: [] }))[0]?.key === "screen:prayer");

// ── كل وجهة موجودة فعلًا في التطبيق
const screenFile = (href: string) => (href === "/clinic" ? "src/app/(tabs)/clinic.tsx" : `src/app${href}.tsx`);
const targets = [...SIDEBAR, SETTINGS, ...MORE_SCREENS];
ok("كل وجهة لها ملف شاشة", targets.every((n) => { const f = existsSync(screenFile(n.href)); if (!f) console.log("   مفقود:", n.href); return f; }));
ok("معرّفات الوجهات فريدة", new Set(targets.map((n) => n.id)).size === targets.length);
ok("تبويبات لوحة العيادة صالحة", targets.filter((n) => n.href === "/clinic").every((n) => ["day", "patients", "money"].includes(n.params?.tab ?? "")));
ok("وجهات اللوحة لا تحتاج معاملات إلزامية (consents يحتاج مريضًا فليست فيها)", !targets.some((n) => n.href === "/clinic/consents"));


// ── تنقّل القوائم (listNav)
eq("stepIndex: توقف عند الطرفين بلا التفاف", [stepIndex(5, 4, 1), stepIndex(5, 0, -1), stepIndex(5, 2, 1), stepIndex(5, 2, -1)], [4, 0, 3, 1]);
eq("stepIndex: بلا تحديد سابق ↓ أول، ↑ آخر", [stepIndex(5, -1, 1), stepIndex(5, -1, -1)], [0, 4]);
eq("stepIndex: قائمة فارغة", stepIndex(0, -1, 1), -1);
eq("shownFor: يمدّد دفعة العرض ليظهر الصف", [shownFor(10, 40, 40), shownFor(40, 40, 40), shownFor(95, 40, 40)], [40, 80, 120]);
eq("scrollToReveal: ظاهر ← لا تمرير، فوق ← للأعلى، تحت ← للأسفل", [scrollToReveal(100, 64, 50, 400), scrollToReveal(20, 64, 100, 400), scrollToReveal(500, 64, 100, 400)], [null, 20, 164]);

// ── المرضى: قائمة + تفاصيل
ok("«المرضى» في الشريط تفتح الشاشة المقسومة", SIDEBAR.find((n) => n.id === "patients")?.href === "/clinic/patients");
eq("PATH_TABLE يحجب شاشة المرضى المقسومة بجدول المرضى", PATH_TABLE["/clinic/patients"], "clinic_patients");
{
  const view = read("src/components/clinic/patient/PatientView.tsx");
  const full = read("src/app/clinic/patient/[id].tsx");
  const split = read("src/app/clinic/patients.tsx");
  ok("شاشة المريض الكاملة غلاف رفيع على PatientView ومحروسة", full.includes("<PatientView id={id} />") && full.includes('withAccess(PatientScreen, "clinic_patients")') && full.split("\n").length < 20);
  ok("الشاشة المقسومة تضمّن PatientView بوضع embedded وبمفتاح المريض (تصفير حالته عند التبديل)", split.includes("<PatientView key={selected}") && split.includes("embedded"));
  ok("الوضع المضمَّن يخفي زر الرجوع، والحذف من «تعديل» يرجع لقائمة المرضى", view.includes("back={!embedded}") && read("src/app/clinic/patient-form.tsx").includes("router.dismissTo"));
  ok("لا مرجع لـuseLocalSearchParams داخل PatientView (المعرّف من الخصائص)", !view.includes("useLocalSearchParams"));
  ok("الشاشة المقسومة تتراجع إلى شاشة كاملة حين تضيق النافذة", split.includes("SPLIT_MIN") && split.includes("router.replace"));
  const pane = read("src/components/clinic/hub/PatientsPane.tsx");
  ok("القائمة لا تحسب الأرصدة لمن لا يرى المال", pane.includes("if (!canPay) return m;"));
  ok("القائمة تسجّل «/» والأسهم وCtrl+E كاختصارات شاشة", ["\"/\"", "\"Down\"", "\"Up\"", "Ctrl+E"].every((k) => pane.includes(k)));
}

// ── إشارات
{
  const s = createSignal(1);
  let n = 0;
  const off = s.subscribe(() => n++);
  s.set(1);
  s.set(2);
  off();
  s.set(3);
  eq("الإشارة: لا إشعار لنفس القيمة، ولا بعد الإلغاء", [n, s.get()], [1, 3]);
}

// ── حرّاس المصدر
const shell = read("src/components/desktop/DesktopShell.web.tsx");
ok("الغلاف يتجاهل المفاتيح أثناء القفل", shell.includes("lockedSignal.get()"));
ok("الغلاف يغلق اللوحات عند القفل", /if \(locked\) setOverlay\(null\)/.test(shell));
ok("الغلاف يربط الاختصارات بمفتاح الجهاز لا بالحرف", shell.includes("eventToSpec(e)") && !/e\.key\b/.test(shell));
ok("الغلاف يتجاهل IME (الكتابة العربية بمحرر إدخال)", shell.includes("e.isComposing"));
const lock = read("src/components/app/LockGate.web.tsx");
ok("LockGate يُبلغ حالة القفل ويستجيب لطلب القفل", lock.includes("lockedSignal.set(mode !== \"open\")") && lock.includes("lockRequestSignal.subscribe"));
const root = read("src/app/_layout.tsx");
ok("الجذر: لا سقف عرض على ويندوز", root.includes('maxWidth: WIDE ? undefined') && root.includes('Platform.OS === "web"'));
ok("الجذر يلفّ الـStack بـDesktopShell", /<DesktopShell>[\s\S]*<Stack[\s\S]*<\/DesktopShell>/.test(root));
ok("bento: السقف 560 للهاتف وبلا سقف على الويب", /maxW: \(typeof document !== "undefined" \? \d{5,} : 560\)/.test(read("src/design/bento.ts")));
ok("الغلاف الأصلي (الهاتف) يمرّر الأبناء فقط", !/document|expo-router/.test(read("src/components/desktop/DesktopShell.tsx")));
{
  // لا يستورد أحد مكوّنات desktop غير الغلاف، فلا يصل كود DOM إلى بناء الأندرويد
  const bad: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|js)$/.test(f) && !p.includes("src/components/desktop/")) {
        for (const m of read(p).matchAll(/@\/components\/desktop\/(\w+)/g)) if (m[1] !== "DesktopShell") bad.push(`${p} → ${m[1]}`);
      }
    }
  };
  walk("src");
  ok("خارج مجلد desktop لا يُستورد إلا DesktopShell", bad.length === 0);
  if (bad.length) console.log(bad.join("\n"));
}
ok("لا AsyncStorage مباشر في مكوّنات desktop", !/AsyncStorage|async-storage/.test(["DesktopShell.web", "Sidebar", "CommandPalette", "ShortcutsSheet"].map((f) => read(`src/components/desktop/${f}.tsx`)).join("\n")));

// ── «الأحدث» في لوحة الأوامر
{
  const today = screenEntries(null).find((e) => e.key === "screen:today")!;
  const money = screenEntries(null).find((e) => e.key === "screen:money")!;
  const rP: PaletteRecent = { href: "/clinic/patients", title: "أحمد علي", icon: "person-outline", params: { id: "1" } };
  const rT: PaletteRecent = { href: today.href!, title: today.label, icon: today.icon };
  const rM: PaletteRecent = { href: money.href!, title: money.label, icon: money.icon, params: money.params };
  const at = (recents: PaletteRecent[], role: Parameters<typeof navAllowed>[1] = null, patients = ps) => buildPalette("", { role, patients, recents });
  eq("بلا أحدث: الأقسام كما كانت", titles("", null), ["أوامر", "الشاشات"]);
  eq("«الأحدث» أول قسم بلا استعلام", at([rP, rT]).map((x) => x.title), ["الأحدث", "أوامر", "الشاشات"]);
  eq("ترتيب الأحدث محفوظ (مريض ثم شاشة)", at([rP, rT])[0].entries.map((e) => e.key), ["recent:patient:1", "recent:screen:today"]);
  ok("شاشة الأحدث تحمل اختصارها الحالي", at([rT])[0].entries[0].spec === today.spec);
  ok("المريض يُعرض باسمه الحالي لا القديم", at([{ ...rP, title: "اسم قديم" }])[0].entries[0].label === "أحمد علي");
  eq("مريض محذوف لا يظهر", at([{ ...rP, params: { id: "999" } }]).map((x) => x.title), ["أوامر", "الشاشات"]);
  eq("مريضان بوسائط مختلفة يظهران معًا", at([rP, { ...rP, params: { id: "3" } }])[0].entries.map((e) => e.key), ["recent:patient:1", "recent:patient:3"]);
  eq("المساعد لا يرى المالية في الأحدث", recentEntries({ role: "assistant", patients: ps, recents: [rM] }), []);
  ok("المالك يراها", recentEntries({ role: "owner", patients: ps, recents: [rM] }).length === 1);
  eq("مسار بلا جدول ولا شاشة شريط لا يظهر", recentEntries({ role: null, patients: ps, recents: [{ href: "/search", title: "بحث", icon: "search" }] }), []);
  const navHrefs = new Set(screenEntries(null).map((e) => e.href));
  const extra = Object.keys(PATH_TABLE).find((h) => !PATH_TABLE[h].startsWith("@") && !navHrefs.has(h) && h !== "/clinic/patients")!;
  eq("مسار له جدول وصلاحية (خارج الشريط) يظهر بعنوانه المحفوظ", recentEntries({ role: null, patients: ps, recents: [{ href: extra, title: "أداة", icon: "construct-outline" }] }).map((e) => e.label), ["أداة"]);
  eq("شاشة الشريط تظهر باسمها الحالي لا المحفوظ", recentEntries({ role: null, patients: ps, recents: [{ ...rT, title: "قديم" }] }).map((e) => e.label), [today.label]);
  eq("التكرار يُدمج", recentEntries({ role: null, patients: ps, recents: [rT, rT] }).length, 1);
  ok("الحد الأعلى للأحدث", recentEntries({ role: null, patients: Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, name: `م${i}` })), recents: Array.from({ length: 9 }, (_, i) => ({ href: "/clinic/patients", title: "x", icon: "i", params: { id: `m${i}` } })) }).length === PALETTE_RECENT_LIMIT);
  ok("مع استعلام لا يظهر قسم الأحدث", !buildPalette("احمد", { role: null, patients: ps, recents: [rP] }).some((x) => x.title === "الأحدث"));
  const store = read("src/store/clinic/useRecents.ts");
  ok("المخزن يميّز الوجهات بالرابط مع الوسائط", /recentKey\(x\) !== recentKey\(r\)/.test(store) && /params\?: Record<string, string>/.test(store));
  ok("الغلاف يسجّل الأحدث من اللوحة والشريط والاختصارات", (read("src/components/desktop/DesktopShell.web.tsx").match(/remember\(\{/g) ?? []).length >= 3);
  ok("اللوحة تقرأ الأحدث من المخزن", /useRecents\(\(s\) => s\.items\)/.test(read("src/components/desktop/CommandPalette.tsx")));
}

if (failed) {
  console.log(`\n${failed} فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
