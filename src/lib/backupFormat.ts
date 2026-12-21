/** صيغة النسخة الاحتياطية والتحقق منها (منطق نقي بلا اعتماد على React Native) */

export const BACKUP_APP = "dentist-planner";
export const BACKUP_VERSION = 1;

export const PLANNER_KEYS = ["events", "tasks", "notes"] as const;
export const CLINIC_KEYS = [
  "patients",
  "appointments",
  "sessions",
  "payments",
  "drugs",
  "prescriptions",
  "inventory",
  "stockMoves",
  "plans",
  "expenses",
] as const;

/** بيانات العيادة الإضافية (store منفصل: useExtras) */
export const EXTRAS_KEYS = ["priceList", "packages", "waitlist", "sterilization", "orthoCases", "consents", "installPlans", "labOrders", "perioCharts", "dentalExams", "invoices"] as const;

/** سجلات النوم (store منفصل: useSleep). تُضاف كحقل اختياري كي تبقى النسخ القديمة صالحة */
export const SLEEP_KEYS = ["logs"] as const;

export type BackupData = {
  planner: Record<(typeof PLANNER_KEYS)[number], unknown[]>;
  clinic: Record<(typeof CLINIC_KEYS)[number], unknown[]>;
  /** قد يغيب في نسخ قديمة */
  extras: Record<(typeof EXTRAS_KEYS)[number], unknown[]>;
  alarms: unknown[];
  /** سجلات النوم؛ يغيب في النسخ القديمة (فلا تُمسح سجلات الهاتف عند استعادتها) */
  sleep?: unknown[];
  /** أماكني ومسارات GPS؛ يغيب في النسخ القديمة (فلا تُمسح أماكن الهاتف عند استعادتها) */
  places?: { places: unknown[]; tracks: unknown[] };
  settings: Record<string, unknown>;
};

export type Backup = { app: string; version: number; exportedAt: string; data: BackupData };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** مصفوفة عناصرها كائنات لها id نصي (وإلا نتجاهل العنصر الفاسد) */
function items(v: unknown): unknown[] {
  return Array.isArray(v) ? v.filter((x) => isObj(x) && typeof x.id === "string" && x.id) : [];
}

export function makeBackup(
  planner: Partial<Record<string, unknown>>,
  clinic: Partial<Record<string, unknown>>,
  alarms: unknown,
  settings: Record<string, unknown>,
  extras: Partial<Record<string, unknown>> = {},
  now: Date = new Date(),
  sleep?: unknown,
  places?: unknown,
): Backup {
  const p = {} as BackupData["planner"];
  for (const k of PLANNER_KEYS) p[k] = items(planner[k]);
  const c = {} as BackupData["clinic"];
  for (const k of CLINIC_KEYS) c[k] = items(clinic[k]);
  const x = {} as BackupData["extras"];
  for (const k of EXTRAS_KEYS) x[k] = items(extras[k]);
  const pl = isObj(places) ? { places: items(places.places), tracks: items(places.tracks) } : undefined;
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: { planner: p, clinic: c, extras: x, alarms: items(alarms), ...(Array.isArray(sleep) ? { sleep: items(sleep) } : {}), ...(pl ? { places: pl } : {}), settings },
  };
}

/**
 * ترحيل الإصدارات: `MIGRATIONS[n]` يحوّل نسخة خام من الإصدار n إلى n+1 (على الكائن الخام قبل التحقق).
 * عند رفع `BACKUP_VERSION` أضف الدالة هنا واختبرها بملف مجمّد من الإصدار القديم في `test-sync-backup.ts`.
 * فارغ الآن (الإصدار 1 الوحيد).
 */
export const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {};

/** يرفع نسخة خام قديمة إلى `target` خطوة خطوة؛ يعيد null إن غاب ترحيل لخطوة */
export function migrateBackup(raw: Record<string, unknown>, target = BACKUP_VERSION, migrations = MIGRATIONS): Record<string, unknown> | null {
  let cur = raw;
  for (let v = cur.version as number; v < target; v++) {
    const step = migrations[v];
    if (!step) return null;
    cur = { ...step(cur), version: v + 1 };
  }
  return cur;
}

/** يحلّل نص ملف ويتحقق منه. يعيد النسخة المنظّفة أو رسالة خطأ. */
export function parseBackup(text: string): { ok: true; backup: Backup } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "الملف ليس نسخة احتياطية صالحة (ليس JSON)." };
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP) return { ok: false, error: "هذا الملف ليس نسخة من Dentist Planner." };
  if (typeof raw.version !== "number" || raw.version > BACKUP_VERSION)
    return { ok: false, error: "النسخة أحدث من هذا التطبيق. حدّث التطبيق أولًا." };
  if (!Number.isInteger(raw.version) || raw.version < 1) return { ok: false, error: "إصدار النسخة غير معروف." };
  const mig = migrateBackup(raw);
  if (!mig) return { ok: false, error: "إصدار النسخة قديم ولا يمكن ترحيله." };
  const d = mig.data;
  if (!isObj(d) || !isObj(d.planner) || !isObj(d.clinic)) return { ok: false, error: "بنية الملف ناقصة." };
  const at = new Date(String(mig.exportedAt));
  return {
    ok: true,
    backup: makeBackup(d.planner, d.clinic, d.alarms, isObj(d.settings) ? d.settings : {}, isObj(d.extras) ? d.extras : {}, isNaN(at.getTime()) ? new Date(0) : at, d.sleep, d.places),
  };
}

/** ما تكتبه الاستعادة في كل مخزن (نقي، ليختبره scripts/test-backup-roundtrip.ts) */
export function restorePatches(b: Backup, settingKeys: string[]) {
  const pick = (keys: readonly string[], src: Record<string, unknown[]>) => Object.fromEntries(keys.map((k) => [k, src[k]]));
  return {
    planner: pick(PLANNER_KEYS, b.data.planner),
    clinic: pick(CLINIC_KEYS, b.data.clinic),
    extras: pick(EXTRAS_KEYS, b.data.extras),
    sleep: b.data.sleep,
    places: b.data.places,
    alarms: b.data.alarms,
    settings: Object.fromEntries(settingKeys.filter((k) => k in b.data.settings).map((k) => [k, b.data.settings[k]])),
  };
}

export function backupCounts(b: Backup): { label: string; n: number }[] {
  return [
    { label: "مرضى", n: b.data.clinic.patients.length },
    { label: "مواعيد عيادة", n: b.data.clinic.appointments.length },
    { label: "جلسات", n: b.data.clinic.sessions.length },
    { label: "دفعات", n: b.data.clinic.payments.length },
    { label: "وصفات", n: b.data.clinic.prescriptions.length },
    { label: "سجلات تعقيم", n: b.data.extras.sterilization.length },
    { label: "ملفات تقويم", n: b.data.extras.orthoCases.length },
    { label: "نماذج موافقة", n: b.data.extras.consents.length },
    { label: "خطط تقسيط", n: b.data.extras.installPlans.length },
    { label: "طلبات مخبر", n: b.data.extras.labOrders.length },
    { label: "فحوصات لثة", n: b.data.extras.perioCharts.length },
    { label: "فحوصات تشخيصية", n: b.data.extras.dentalExams.length },
    { label: "فواتير", n: b.data.extras.invoices.length },
    { label: "أحداث", n: b.data.planner.events.length },
    { label: "مهام", n: b.data.planner.tasks.length },
    { label: "سجلات نوم", n: b.data.sleep?.length ?? 0 },
    { label: "أماكن", n: b.data.places?.places.length ?? 0 },
    { label: "مسارات GPS", n: b.data.places?.tracks.length ?? 0 },
  ];
}

// ───────────── «تجربة نسخة»: فحص دون استعادة ─────────────

const KEY_LABELS: Record<string, string> = {
  events: "أحداث",
  tasks: "مهام",
  notes: "ملاحظات",
  patients: "مرضى",
  appointments: "مواعيد العيادة",
  sessions: "جلسات",
  payments: "دفعات",
  drugs: "أدوية",
  prescriptions: "وصفات",
  inventory: "مخزون",
  stockMoves: "حركات المخزون",
  plans: "خطط علاج",
  expenses: "مصاريف",
  priceList: "قائمة الأسعار",
  packages: "حزم",
  waitlist: "قائمة الانتظار",
  sterilization: "سجلات تعقيم",
  orthoCases: "ملفات تقويم",
  consents: "نماذج موافقة",
  installPlans: "خطط تقسيط",
  labOrders: "طلبات مخبر",
  perioCharts: "فحوصات لثة",
  dentalExams: "فحوصات تشخيصية",
  invoices: "فواتير",
  alarms: "منبّهات",
};

/** مجموعات فيها `patientId`: يُفحص أن المريض موجود في النسخة */
const PATIENT_LINKED = ["appointments", "sessions", "payments", "plans", "prescriptions"] as const;

export type BackupReport =
  | { ok: false; error: string }
  | {
      ok: true;
      version: number;
      /** null = تاريخ غير معروف */
      exportedAt: Date | null;
      counts: { label: string; n: number }[];
      /** عناصر فاسدة (بلا id) سيُسقطها التطبيق عند الاستعادة */
      dropped: { label: string; n: number }[];
      /** مجموعات غائبة من الملف (لن تتأثر ببيانات الهاتف أو تُفرَّغ؛ انظر الملاحظات) */
      missing: string[];
      /** سجلات تشير إلى مريض غير موجود في النسخة */
      orphans: { label: string; n: number }[];
      /** هل في النسخة أي بيانات؟ */
      empty: boolean;
      /** سليمة تمامًا: بلا فاسد ولا غائب ولا يتيم وليست فارغة */
      clean: boolean;
    };

/** يفحص نص نسخة (بعد فك التشفير) ويصف حالتها دون لمس أي مخزن. منطق نقي. */
export function inspectBackupText(text: string): BackupReport {
  const parsed = parseBackup(text);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const b = parsed.backup;
  // الخام بعد الترحيل لنعدّ ما أُسقط
  const raw = JSON.parse(text) as Record<string, unknown>;
  const mig = migrateBackup(raw) ?? raw;
  const d = (isObj(mig.data) ? mig.data : {}) as Record<string, unknown>;
  const rawPlanner = isObj(d.planner) ? d.planner : {};
  const rawClinic = isObj(d.clinic) ? d.clinic : {};
  const rawExtras = isObj(d.extras) ? d.extras : null;

  const dropped: { label: string; n: number }[] = [];
  const missing: string[] = [];
  const check = (group: Record<string, unknown>, keys: readonly string[]) => {
    for (const k of keys) {
      const v = group[k];
      if (!Array.isArray(v)) {
        missing.push(KEY_LABELS[k] ?? k);
        continue;
      }
      const bad = v.length - items(v).length;
      if (bad > 0) dropped.push({ label: KEY_LABELS[k] ?? k, n: bad });
    }
  };
  check(rawPlanner, PLANNER_KEYS);
  check(rawClinic, CLINIC_KEYS);
  if (rawExtras) check(rawExtras, EXTRAS_KEYS);
  else missing.push("بيانات العيادة الإضافية (فواتير، تقويم، مخبر...)");
  if (Array.isArray(d.alarms)) {
    const bad = d.alarms.length - items(d.alarms).length;
    if (bad > 0) dropped.push({ label: KEY_LABELS.alarms, n: bad });
  } else missing.push(KEY_LABELS.alarms);

  const ids = new Set((b.data.clinic.patients as { id: string }[]).map((p) => p.id));
  const orphans: { label: string; n: number }[] = [];
  for (const k of PATIENT_LINKED) {
    const n = (b.data.clinic[k] as { patientId?: unknown }[]).filter((x) => typeof x.patientId === "string" && x.patientId && !ids.has(x.patientId)).length;
    if (n > 0) orphans.push({ label: KEY_LABELS[k], n });
  }

  const counts = backupCounts(b);
  const empty = counts.every((c) => c.n === 0);
  const t = new Date(b.exportedAt);
  const at = t.getTime() > 0 ? t : null;
  return { ok: true, version: Number(mig.version) || BACKUP_VERSION, exportedAt: at, counts, dropped, missing, orphans, empty, clean: !empty && !dropped.length && !missing.length && !orphans.length };
}

/** نص تقرير التجربة للعرض (عربي) */
export function formatReport(r: BackupReport, locale = "ar-SY"): string {
  if (!r.ok) return `❌ ${r.error}`;
  const out: string[] = [];
  out.push(r.clean ? "✅ النسخة سليمة وقابلة للاستعادة." : r.empty ? "⚠️ النسخة صالحة لكنها فارغة." : "⚠️ النسخة قابلة للاستعادة لكن فيها ملاحظات.");
  out.push(`تاريخ النسخة: ${r.exportedAt ? r.exportedAt.toLocaleDateString(locale) : "غير معروف"}`);
  const nz = r.counts.filter((c) => c.n > 0).map((c) => `${c.label}: ${c.n}`);
  out.push(nz.length ? nz.join(" • ") : "لا بيانات.");
  if (r.dropped.length) out.push(`عناصر تالفة تُسقَط عند الاستعادة: ${r.dropped.map((x) => `${x.label} (${x.n})`).join("، ")}`);
  if (r.orphans.length) out.push(`سجلات لمريض غير موجود في النسخة: ${r.orphans.map((x) => `${x.label} (${x.n})`).join("، ")}`);
  if (r.missing.length) out.push(`أقسام غائبة من الملف (تصير فارغة عند الاستعادة): ${r.missing.join("، ")}`);
  out.push("لم يتغيّر شيء في بياناتك.");
  return out.join("\n");
}
