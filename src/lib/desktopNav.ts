/**
 * تنقّل ويندوز واختصاراته: بيانات ومنطق نقي (بلا React ولا DOM) فيُختبر في Node.
 * npx --yes tsx scripts/test-desktop-shortcuts.ts
 *
 * المبدأ: الاختصارات تُطابَق بمفتاح الجهاز الفعلي (event.code) لا بالحرف، فتعمل Ctrl+K
 * والكيبورد عربي. ولا تُستعمل Alt أبدًا: ضغطها وحدها تُظهر قائمة Planner المخفية (desktop/main.js).
 */
import type { ClinicRole } from "./clinicOrg";
import { canAccess, PATH_TABLE } from "./permissions";
import { patientMatches } from "./patientSearch";
import { normAr } from "./smartParse/text";
import { toISO } from "./dates";
import { appointmentsByType, parseTypeQuery, typeQueryTitle } from "./typeQuery";
import type { Appointment } from "@/types";
import type { HubTab } from "./desktopSignals";

/* ───────────────────────── الوجهات ───────────────────────── */

export type NavItem = {
  id: string;
  label: string;
  /** اسم Ionicons */
  icon: string;
  href: string;
  params?: Record<string, string>;
  /** جدول الصلاحية؛ وإلا يُؤخذ من PATH_TABLE */
  table?: string;
  /** كلمات بحث إضافية للوحة الأوامر */
  keys?: string;
};

/** عناصر الشريط الجانبي بالترتيب؛ أول تسعة منها تأخذ Ctrl+1 … Ctrl+9 */
export const SIDEBAR: NavItem[] = [
  { id: "today", label: "اليوم", icon: "today-outline", href: "/clinic/today", table: "clinic_appointments", keys: "كرسي وصول انهاء الزيارة" },
  { id: "appts", label: "المواعيد", icon: "calendar-outline", href: "/clinic", params: { tab: "day" }, table: "clinic_appointments", keys: "موعد جدول حجز" },
  { id: "patients", label: "المرضى", icon: "people-outline", href: "/clinic/patients", table: "clinic_patients", keys: "مريض ملفات قائمه" },
  { id: "money", label: "المالية", icon: "wallet-outline", href: "/clinic", params: { tab: "money" }, table: "clinic_payments", keys: "ذمم دفعات ديون" },
  { id: "needs", label: "يحتاجون موعدًا", icon: "hourglass-outline", href: "/clinic/waitlist", table: "clinic_waitlist", keys: "انتظار استدعاء" },
  { id: "followups", label: "المتابعة", icon: "notifications-outline", href: "/clinic/followups", table: "clinic_patients", keys: "دوريه تذكير" },
  { id: "invoices", label: "الفواتير", icon: "receipt-outline", href: "/clinic/invoices" },
  { id: "lab", label: "المخبر", icon: "flask-outline", href: "/clinic/lab", table: "clinic_lab_orders", keys: "تركيب تيجان" },
  { id: "reports", label: "التقارير", icon: "bar-chart-outline", href: "/clinic/reports", keys: "احصاء ايرادات" },
];

/** مجموعة مثبّتة أعلى الشريط: الرئيسية والصلاة. بلا أرقام اختصار (Ctrl+1…9 محجوزة لـSIDEBAR) */
export const PINNED: NavItem[] = [
  { id: "home", label: "الرئيسية", icon: "home-outline", href: "/", keys: "بداية الصفحه الاولى" },
  { id: "prayer", label: "الصلاة", icon: "moon-outline", href: "/prayer", keys: "اذان مواقيت صلاه" },
];

export const SETTINGS: NavItem = { id: "settings", label: "الإعدادات", icon: "settings-outline", href: "/clinic/settings", table: "clinic_settings", keys: "ضبط عيادة عمله" };

/** شاشات بلا عنصر في الشريط، تُفتح من لوحة الأوامر فقط (كلها بلا معاملات إلزامية) */
export const MORE_SCREENS: NavItem[] = [
  { id: "installments", label: "الأقساط", icon: "card-outline", href: "/clinic/installments", keys: "تقسيط" },
  { id: "prices", label: "قائمة الأسعار", icon: "pricetag-outline", href: "/clinic/prices", table: "clinic_price_list", keys: "تسعير" },
  { id: "procedures", label: "الإجراءات", icon: "construct-outline", href: "/clinic/procedures", keys: "علاجات" },
  { id: "inventory", label: "المخزون", icon: "cube-outline", href: "/clinic/inventory", table: "clinic_inventory", keys: "مستلزمات مواد" },
  { id: "expenses", label: "المصروفات", icon: "cash-outline", href: "/clinic/expenses", keys: "نفقات" },
  { id: "daily-close", label: "إغلاق اليوم", icon: "lock-closed-outline", href: "/clinic/daily-close", keys: "صندوق" },
  { id: "insights", label: "الإحصاءات", icon: "pie-chart-outline", href: "/clinic/insights", keys: "تحليل" },
  { id: "profit", label: "الربح", icon: "trending-up-outline", href: "/clinic/profit", keys: "ارباح" },
  { id: "drugs", label: "الأدوية", icon: "medkit-outline", href: "/clinic/drugs", table: "clinic_drugs", keys: "وصفه" },
  { id: "templates", label: "القوالب", icon: "document-text-outline", href: "/clinic/templates", keys: "قوالب جلسات وصفات" },
  { id: "sterilization", label: "التعقيم", icon: "water-outline", href: "/clinic/sterilization" },
  { id: "import", label: "استيراد مرضى", icon: "download-outline", href: "/clinic/import", table: "clinic_patients", keys: "اكسل" },
  { id: "search", label: "بحث شامل", icon: "search-outline", href: "/clinic/search", keys: "مواعيد مرضى" },
];

export function navAllowed(item: NavItem, role: ClinicRole | null | undefined): boolean {
  const table = item.table ?? PATH_TABLE[item.href];
  return !table || canAccess(role, table);
}

/** أي عنصر في الشريط يُظهَر نشطًا لهذا المسار (والتبويب الحالي في لوحة العيادة) */
export function activeNavId(pathname: string, hubTab: HubTab): string | null {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/clinic") return hubTab === "patients" ? "patients" : hubTab === "money" ? "money" : "appts";
  if (p.startsWith("/clinic/patient")) return "patients";
  if (p.startsWith("/clinic/appointment-form")) return "appts";
  const hit = [...PINNED, ...SIDEBAR, SETTINGS].find((n) => n.href !== "/clinic" && n.href === p);
  return hit?.id ?? null;
}

/* ───────────────────────── الاختصارات ───────────────────────── */

export type ShortcutGroup = "عام" | "تنقّل" | "إنشاء";
export type ShortcutDef = { id: string; spec: string; alt?: string[]; label: string; group: ShortcutGroup };

export const GLOBAL_SHORTCUTS: ShortcutDef[] = [
  { id: "palette", spec: "Ctrl+K", label: "لوحة الأوامر والبحث", group: "عام" },
  { id: "help", spec: "Ctrl+/", alt: ["F1"], label: "عرض الاختصارات", group: "عام" },
  { id: "lock", spec: "Ctrl+L", label: "قفل البرنامج", group: "عام" },
  { id: "sidebar", spec: "Ctrl+B", label: "طي الشريط الجانبي أو فتحه", group: "عام" },
  { id: "back", spec: "Ctrl+[", label: "رجوع", group: "عام" },
  { id: "new-patient", spec: "Ctrl+N", label: "مريض جديد", group: "إنشاء" },
  { id: "new-appt", spec: "Ctrl+Shift+N", label: "موعد جديد", group: "إنشاء" },
  ...SIDEBAR.slice(0, 9).map((n, i): ShortcutDef => ({ id: `nav:${n.id}`, spec: `Ctrl+${i + 1}`, label: n.label, group: "تنقّل" })),
  { id: `nav:${SETTINGS.id}`, spec: "Ctrl+,", label: SETTINGS.label, group: "تنقّل" },
];

const BY_SPEC = new Map<string, ShortcutDef>();
for (const d of GLOBAL_SHORTCUTS) for (const s of [d.spec, ...(d.alt ?? [])]) BY_SPEC.set(s, d);

export const findGlobal = (spec: string): ShortcutDef | undefined => BY_SPEC.get(spec);
export const specOf = (id: string): string | undefined => GLOBAL_SHORTCUTS.find((d) => d.id === id)?.spec;
export const isGlobalSpec = (spec: string) => BY_SPEC.has(spec);

/** حدث لوحة مفاتيح بالقدر الذي نحتاجه (يُختبر بلا DOM) */
export type KeyEventLike = { code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean };

const NAMED: Record<string, string> = {
  Comma: ",", Period: ".", Slash: "/", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=",
  Escape: "Esc", Enter: "Enter", NumpadEnter: "Enter", Space: "Space", Tab: "Tab", Backspace: "Backspace", Delete: "Delete",
  ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
};

/** اسم المفتاح من رمز الجهاز (KeyK ← K، Digit1 ← 1). لا يتأثر بلغة الكيبورد */
export function codeToKey(code: string): string | null {
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^(?:Digit|Numpad)([0-9])$/.exec(code);
  if (m) return m[1];
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  return NAMED[code] ?? null;
}

/** صيغة موحّدة: "Ctrl+Shift+N". الترتيب ثابت: Ctrl ثم Alt ثم Shift ثم المفتاح */
export function eventToSpec(e: KeyEventLike): string | null {
  const key = codeToKey(e.code);
  if (!key) return null;
  const mods: string[] = [];
  if (e.ctrlKey || e.metaKey) mods.push("Ctrl");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  return [...mods, key].join("+");
}

/** هل في الصيغة مفتاح تعديل (Ctrl/Alt)؟ الاختصارات بلا تعديل لا تعمل أثناء الكتابة في حقل */
export const hasCtrlOrAlt = (spec: string) => /^(Ctrl|Alt)\+/.test(spec);

/* اختصارات خاصة بالشاشة: تسجّلها الشاشة وهي في البؤرة وتُسحب عند مغادرتها */
export type ScreenShortcut = { spec: string; label: string; run: () => void };
const screenLists: ScreenShortcut[][] = [];

/** تعيد دالة الإلغاء. أي اختصار يطابق اختصارًا عامًّا يُسقَط (الشاشة لا تتجاوز العام) */
export function registerScreenShortcuts(list: ScreenShortcut[]): () => void {
  const safe = list.filter((s) => !isGlobalSpec(s.spec) && !/^Alt\+/.test(s.spec));
  screenLists.push(safe);
  return () => {
    const i = screenLists.indexOf(safe);
    if (i >= 0) screenLists.splice(i, 1);
  };
}
export const getScreenShortcuts = (): ScreenShortcut[] => screenLists.flat();
export function findScreenShortcut(spec: string): ScreenShortcut | undefined {
  for (let i = screenLists.length - 1; i >= 0; i--) {
    const hit = screenLists[i].find((s) => s.spec === spec);
    if (hit) return hit;
  }
  return undefined;
}

/* ───────────────────────── لوحة الأوامر ───────────────────────── */

export type ActionId = "new-patient" | "new-appt" | "lock" | "help" | "sidebar";
type ActionDef = { id: ActionId; label: string; icon: string; table?: string; write?: boolean; keys?: string };

const ACTIONS: ActionDef[] = [
  { id: "new-patient", label: "مريض جديد", icon: "person-add-outline", table: "clinic_patients", write: true, keys: "اضافة تسجيل ملف جديد" },
  { id: "new-appt", label: "موعد جديد", icon: "add-circle-outline", table: "clinic_appointments", write: true, keys: "حجز احجز" },
  { id: "lock", label: "قفل البرنامج", icon: "lock-closed-outline", keys: "اغلاق كلمه المرور" },
  { id: "help", label: "عرض الاختصارات", icon: "keypad-outline", keys: "مساعده لوحه المفاتيح" },
  { id: "sidebar", label: "طي الشريط الجانبي أو فتحه", icon: "contract-outline", keys: "القائمه الجانبيه" },
];

export type PaletteEntry = {
  key: string;
  kind: "action" | "screen" | "patient";
  label: string;
  sub?: string;
  icon: string;
  /** اختصار لوحة المفاتيح لعرضه بجانب العنصر */
  spec?: string;
  action?: ActionId;
  href?: string;
  params?: Record<string, string>;
};
export type PaletteSection = { title: string; entries: PaletteEntry[] };

/** وجهة فُتحت مؤخرًا (شكلها شكل `useRecents`، دون استيراد المخزن هنا ليبقى الملف نقيًّا) */
export type PaletteRecent = { href: string; title: string; icon: string; params?: Record<string, string> };

export type PaletteContext = {
  role: ClinicRole | null | undefined;
  patients: { id: string; name: string; phone?: string; fileNumber?: string; tags?: string[]; status?: string }[];
  /** الأحدث أولًا؛ تُعرض في قسم «الأحدث» حين لا استعلام */
  recents?: PaletteRecent[];
  /** مواعيد العيادة لبحث «نوع + يوم» (أ8)؛ بدونها لا يظهر ذلك القسم */
  appointments?: Appointment[];
  /** تاريخ اليوم YYYY-MM-DD لحساب «غدًا»؛ الافتراضي تاريخ الجهاز */
  today?: string;
};

export const PALETTE_PATIENT_LIMIT = 8;
export const PALETTE_RECENT_LIMIT = 5;

const sameParams = (a?: Record<string, string>, b?: Record<string, string>) =>
  JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b ?? {}).sort());

/**
 * قسم «الأحدث»: آخر مرضى وشاشات فُتحت، بعد تنقيتها بالصلاحية والوجود:
 * شاشة الشريط تُعرض باسمها واختصارها الحاليين؛ مريض محذوف أو بلا صلاحية لا يظهر؛
 * وأي مسار آخر يظهر فقط إن كان له جدول في `PATH_TABLE` وصلاحية عليه.
 */
export function recentEntries(ctx: PaletteContext): PaletteEntry[] {
  const screens = screenEntries(ctx.role);
  const out: PaletteEntry[] = [];
  const seen = new Set<string>();
  for (const r of ctx.recents ?? []) {
    let e: PaletteEntry | null = null;
    if (r.href === "/clinic/patients" && r.params?.id) {
      const p = canAccess(ctx.role, "clinic_patients") ? ctx.patients.find((x) => x.id === r.params!.id) : undefined;
      if (p) e = { key: `recent:patient:${p.id}`, kind: "patient", label: p.name, sub: p.phone || (p.fileNumber ? `ملف ${p.fileNumber}` : undefined), icon: "person-outline", href: r.href, params: r.params };
    } else {
      const s = screens.find((x) => x.href === r.href && sameParams(x.params, r.params));
      if (s) e = { ...s, key: `recent:${s.key}` };
      else {
        const table = PATH_TABLE[r.href];
        if (table && canAccess(ctx.role, table)) e = { key: `recent:path:${r.href}`, kind: "screen", label: r.title, icon: r.icon, href: r.href, params: r.params };
      }
    }
    if (e && !seen.has(e.key)) {
      seen.add(e.key);
      out.push(e);
      if (out.length >= PALETTE_RECENT_LIMIT) break;
    }
  }
  return out;
}

/** درجة تطابق كل كلمة من الاستعلام مع أي حقل (0 = لا تطابق). الكلمات كلها لازمة */
function score(query: string, fields: (string | undefined)[]): number {
  const tokens = normAr(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return 1;
  const hay = fields.filter(Boolean).map((f) => normAr(f as string));
  let total = 0;
  for (const tk of tokens) {
    let best = 0;
    for (const t of hay) {
      if (t === tk) best = Math.max(best, 4);
      else if (t.startsWith(tk)) best = Math.max(best, 3);
      else if (t.split(/\s+/).some((w) => w.startsWith(tk))) best = Math.max(best, 2);
      else if (t.includes(tk)) best = Math.max(best, 1);
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

function rank<T>(items: T[], s: (x: T) => number): T[] {
  return items
    .map((x, i) => ({ x, i, s: s(x) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((r) => r.x);
}

export function screenEntries(role: ClinicRole | null | undefined): PaletteEntry[] {
  const navSpec = new Map(GLOBAL_SHORTCUTS.filter((d) => d.id.startsWith("nav:")).map((d) => [d.id.slice(4), d.spec]));
  return [...PINNED, ...SIDEBAR, SETTINGS, ...MORE_SCREENS]
    .filter((n) => navAllowed(n, role))
    .map((n) => ({ key: `screen:${n.id}`, kind: "screen" as const, label: n.label, icon: n.icon, href: n.href, params: n.params, spec: navSpec.get(n.id) }));
}

export function actionEntries(role: ClinicRole | null | undefined): PaletteEntry[] {
  return ACTIONS.filter((a) => !a.table || canAccess(role, a.table, !!a.write)).map((a) => ({
    key: `action:${a.id}`,
    kind: "action" as const,
    label: a.label,
    icon: a.icon,
    action: a.id,
    spec: specOf(a.id),
  }));
}

/**
 * أقسام اللوحة. بلا استعلام: «الأحدث» (إن وُجد) ثم الأوامر ثم الشاشات (لا أسماء مرضى بلا طلب إلا ما فتحتَه مؤخرًا).
 * مع استعلام: أوامر وشاشات مطابقة مرتّبة بالأقرب، ثم المرضى (حتى 8، النشطون أولًا).
 */
export function buildPalette(query: string, ctx: PaletteContext): PaletteSection[] {
  const q = query.trim();
  const actions = actionEntries(ctx.role);
  const screens = screenEntries(ctx.role);
  const kw = new Map<string, string | undefined>([
    ...ACTIONS.map((a): [string, string | undefined] => [`action:${a.id}`, a.keys]),
    ...[...PINNED, ...SIDEBAR, SETTINGS, ...MORE_SCREENS].map((n): [string, string | undefined] => [`screen:${n.id}`, n.keys]),
  ]);
  const sections: PaletteSection[] = [];
  if (!q) {
    const recent = recentEntries(ctx);
    if (recent.length) sections.push({ title: "الأحدث", entries: recent });
    if (actions.length) sections.push({ title: "أوامر", entries: actions });
    if (screens.length) sections.push({ title: "الشاشات", entries: screens });
    return sections;
  }
  const a = rank(actions, (e) => score(q, [e.label, kw.get(e.key)]));
  const s = rank(screens, (e) => score(q, [e.label, kw.get(e.key)]));
  if (a.length) sections.push({ title: "أوامر", entries: a });
  if (s.length) sections.push({ title: "الشاشات", entries: s });
  // «تقويم غدًا»: مواعيد حسب النوع واليوم (أ8) قبل المرضى
  if (ctx.appointments && canAccess(ctx.role, "clinic_appointments") && canAccess(ctx.role, "clinic_patients")) {
    const today = ctx.today ?? toISO(new Date());
    const tq = parseTypeQuery(q, today);
    if (tq) {
      const byId = new Map(ctx.patients.map((p) => [p.id, p]));
      const hits = appointmentsByType(tq, ctx.appointments, byId as never, today).slice(0, 8);
      if (hits.length)
        sections.push({
          title: typeQueryTitle(tq),
          entries: hits.map((a): PaletteEntry => ({
            key: `typeappt:${a.id}`,
            kind: "patient",
            label: `${byId.get(a.patientId)?.name ?? "مريض"} — ${a.procedure}`,
            sub: `${a.date} • ${a.startTime}`,
            icon: "calendar-outline",
            href: "/clinic/patients",
            params: { id: a.patientId },
          })),
        });
    }
  }
  if (canAccess(ctx.role, "clinic_patients")) {
    const lead = normAr(q);
    const found = ctx.patients
      .filter((p) => patientMatches(p, q))
      .sort((x, y) => {
        const ax = x.status === "finished" ? 1 : 0;
        const ay = y.status === "finished" ? 1 : 0;
        if (ax !== ay) return ax - ay;
        const sx = normAr(x.name).startsWith(lead) ? 0 : 1;
        const sy = normAr(y.name).startsWith(lead) ? 0 : 1;
        return sx - sy || x.name.localeCompare(y.name, "ar");
      })
      .slice(0, PALETTE_PATIENT_LIMIT)
      .map((p): PaletteEntry => ({
        key: `patient:${p.id}`,
        kind: "patient",
        label: p.name,
        sub: p.phone || (p.fileNumber ? `ملف ${p.fileNumber}` : undefined),
        icon: "person-outline",
        href: "/clinic/patients",
        params: { id: p.id },
      }));
    if (found.length) sections.push({ title: "المرضى", entries: found });
  }
  return sections;
}

export const flattenPalette = (sections: PaletteSection[]): PaletteEntry[] => sections.flatMap((s) => s.entries);

/** Esc وCtrl+Z: لا يُسجَّلان اختصارين عامّين كي لا يُفسدا الكتابة في الحقول ولا إغلاق النوافذ المنبثقة */
export function builtinKey(
  spec: string,
  s: { editable: boolean; dialog: boolean; canUndo: boolean; canBack: boolean },
): "undo" | "back" | "blur" | null {
  if (s.dialog) return null; // النافذة المنبثقة تغلق نفسها بـEsc
  if (spec === "Ctrl+Z") return !s.editable && s.canUndo ? "undo" : null;
  if (spec === "Esc") return s.editable ? "blur" : s.canBack ? "back" : null;
  return null;
}
