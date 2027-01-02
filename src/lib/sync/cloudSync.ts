import { afterFilter, pullPages } from "@/lib/sync/pullPages";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { secureStateStorage, flushSecure } from "@/lib/data/secureStore";
import { mergeItems, stable } from "@/lib/sync/syncMerge";
import { listSlice, type Slice } from "@/lib/sync/listSlice";
import { planPull, planPush, sendRows, type PullRow } from "@/lib/sync/syncPlan";
import { useOrg } from "@/lib/account/clinicOrg";
import { seedOwnerBrand } from "@/lib/theme/ownerBrand";
import { omitClinic, pickClinic } from "@/lib/account/clinicSettings";
import { canAccess } from "@/lib/account/permissions";
import { supabase } from "@/lib/sync/supabase";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { usePlanner } from "@/store/personal/usePlanner";
import { usePrayerLog } from "@/store/prayer/usePrayerLog";
import { useQuranPrefs } from "@/store/prayer/useQuranPrefs";
import { useWeather } from "@/store/personal/useWeather";
import { useSyncConflicts } from "@/store/account/useSyncConflicts";
import { conflictKey, resolutionPlan, tableLabel, type SyncConflict } from "@/lib/sync/syncConflictLog";
import { DEFAULT_SETTINGS, useSettings } from "@/store/settings/useSettings";

/**
 * مزامنة «محليًا أولًا»: التطبيق يعمل دون إنترنت، وتُرفع التغييرات وتُسحب عند توفر الاتصال.
 * كل جدول بعمود data (jsonb) + deleted + updated_at (يضبطه الخادم). الحذف يُرسل كعلامة deleted.
 * التعارض: آخر كاتب يفوز، ولا يُستبدل عنصر محلي لم يُرفع بعد.
 */

type Item = { id: string; [k: string]: any };

/** سجل وحيد (id = main) لإعدادات صغيرة: تتغلّب نسخة السحابة في الجهاز الجديد */
function singletonSlice(table: string, get: () => Record<string, any>, apply: (patch: Record<string, any>) => void): Slice {
  return {
    table,
    singleton: true,
    get: () => [{ ...get(), id: "main" }],
    merge: (ups) => {
      const row = ups.find((u) => u.id === "main");
      if (!row) return;
      const { id: _id, ...patch } = row;
      apply(patch);
    },
  };
}

/** سجل «صليت»: صف لكل يوم (id = التاريخ). مؤقّتات التأجيل تبقى محلية */
const prayerDaysSlice: Slice = {
  table: "user_prayer_days",
  get: () => Object.entries(usePrayerLog.getState().done).map(([iso, v]) => ({ id: iso, ...v })),
  merge: (ups, rm) =>
    usePrayerLog.setState((s) => {
      const done = { ...s.done };
      for (const id of rm) delete done[id];
      for (const u of ups) {
        const { id, ...rest } = u;
        done[id] = rest;
      }
      return { done };
    }),
};

const quranSlice = singletonSlice(
  "user_quran",
  () => {
    const q = useQuranPrefs.getState();
    return { fontSize: q.fontSize, paper: q.paper, tajweed: q.tajweed, lastPage: q.lastPage, bookmarks: q.bookmarks };
  },
  (patch) => useQuranPrefs.setState(patch as never),
);

/** المدن والوحدات والتنبيهات (دون موضع المدينة الحالية والتخزين المؤقت) */
const weatherSlice = singletonSlice(
  "user_weather",
  () => {
    const w = useWeather.getState();
    return { cities: w.cities, units: w.units, rainAlert: w.rainAlert, severeAlert: w.severeAlert };
  },
  (patch) =>
    useWeather.setState((s) => {
      const cities = Array.isArray(patch.cities) && patch.cities.length ? patch.cities : s.cities;
      return { ...(patch as Partial<ReturnType<typeof useWeather.getState>>), cities, index: Math.min(s.index, cities.length - 1) };
    }),
);

/** إعدادات المستخدم الشخصية فقط (user_settings). حقول العيادة تُزامَن في clinic_settings بمفتاح العيادة */
const SETTINGS_KEYS = Object.keys(omitClinic(DEFAULT_SETTINGS));

const settingsSlice: Slice = {
  table: "user_settings",
  singleton: true,
  get: () => {
    const s = useSettings.getState() as unknown as Record<string, unknown>;
    const data: Item = { id: "main" };
    for (const k of SETTINGS_KEYS) data[k] = s[k];
    return [data];
  },
  merge: (ups) => {
    const row = ups.find((u) => u.id === "main");
    if (!row) return;
    const { id: _id, ...patch } = row;
    // صفوف قديمة (قبل 0017) تحوي حقول العيادة: نتجاهلها، المرجع الآن clinic_settings
    useSettings.setState(omitClinic(patch) as never);
  },
};

const activeRole = () => useOrg.getState().active();

/**
 * إعدادات العيادة المشتركة (الاسم، الشعار، الدوام، العملة، بيانات المستندات): صف واحد لكل عيادة.
 * المالك والطبيب يكتبان؛ السكرتارية والمساعد يقرآن فقط، فنسخة السحابة هي المرجع عندهم وتعديلاتهم المحلية تُهمَل.
 */
const clinicSettingsSlice: Slice = {
  ...singletonSlice(
    "clinic_settings",
    () => pickClinic(useSettings.getState() as never),
    (patch) => useSettings.setState(pickClinic(patch) as never),
  ),
  cloudWins: () => !canAccess(activeRole(), "clinic_settings", true),
  canPush: () => canAccess(activeRole(), "clinic_settings", true),
};

const SLICES: Slice[] = [
  listSlice("planner_events", usePlanner, "events"),
  listSlice("planner_tasks", usePlanner, "tasks"),
  listSlice("clinic_patients", useClinic, "patients"),
  listSlice("clinic_appointments", useClinic, "appointments"),
  listSlice("clinic_sessions", useClinic, "sessions"),
  listSlice("clinic_payments", useClinic, "payments"),
  listSlice("clinic_drugs", useClinic, "drugs"),
  listSlice("clinic_prescriptions", useClinic, "prescriptions"),
  listSlice("clinic_inventory", useClinic, "inventory"),
  listSlice("clinic_stock_moves", useClinic, "stockMoves"),
  listSlice("clinic_treatment_plans", useClinic, "plans"),
  listSlice("clinic_expenses", useClinic, "expenses"),
  listSlice("clinic_price_list", useExtras, "priceList"),
  listSlice("clinic_packages", useExtras, "packages"),
  listSlice("clinic_waitlist", useExtras, "waitlist"),
  listSlice("clinic_sterilization", useExtras, "sterilization"),
  listSlice("clinic_ortho_cases", useExtras, "orthoCases"),
  // التوقيع بالإصبع بيانات حسّاسة: يبقى على الجهاز ولا يُرفع (النسخ الاحتياطي المشفّر يحمله)
  listSlice("clinic_consents", useExtras, "consents", ["signature"]),
  listSlice("clinic_install_plans", useExtras, "installPlans"),
  listSlice("clinic_lab_orders", useExtras, "labOrders"),
  listSlice("clinic_perio_charts", useExtras, "perioCharts"),
  listSlice("clinic_dental_exams", useExtras, "dentalExams"),
  listSlice("clinic_invoices", useExtras, "invoices"),
  prayerDaysSlice,
  quranSlice,
  weatherSlice,
  clinicSettingsSlice,
  settingsSlice,
];

const K = {
  owner: "dp.cloud.owner",
  snap: (u: string) => `dp.cloud.snap.${u}`,
  pull: (u: string) => `dp.cloud.pull.${u}`,
};

type Snap = Record<string, Record<string, string>>;
type PullMap = Record<string, string>;

/** جداول العيادة مشتركة بين أعضاء العيادة (clinic_id)؛ الباقي شخصي (user_id) */
const isClinicTable = (table: string) => table.startsWith("clinic_");
/** مفتاح اللقطة/المؤشر: جداول العيادة منفصلة لكل عيادة كي لا تختلط عند التبديل */
const skey = (slice: Slice, clinicId: string | null) => (isClinicTable(slice.table) && clinicId ? `${slice.table}@${clinicId}` : slice.table);

/** لقطة المزامنة تحوي نسخة من بيانات المرضى، فتُقرأ وتُكتب عبر التخزين المشفّر */
async function readJSON<T>(key: string, fallback: T, secure = false): Promise<T> {
  try {
    const raw = secure ? await secureStateStorage.getItem(key) : await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function getOwner() {
  return AsyncStorage.getItem(K.owner);
}
export async function setOwner(userId: string) {
  await AsyncStorage.setItem(K.owner, userId);
}

/** ينسى لقطة المزامنة ومؤشر السحب لهذا الحساب. بعد مسح الجهاز يلزم ذلك كي يعيد الدخول التالي سحب كل شيء من السحابة */
export async function forgetSyncState(userId: string) {
  await secureStateStorage.removeItem(K.snap(userId)).catch(() => undefined);
  await AsyncStorage.removeItem(K.pull(userId)).catch(() => undefined);
}

/** يمسح بيانات الجهاز المحلية (عند تسجيل دخول حساب مختلف) */
/** وصف السجل للعرض: نوعه + اسم المريض (إن وُجد) + اسمه/عنوانه */
function itemLabel(table: string, item: Item | undefined): string {
  if (!item) return tableLabel(table);
  const pid = typeof item.patientId === "string" ? item.patientId : undefined;
  const pname = pid ? useClinic.getState().patients.find((x) => x.id === pid)?.name : undefined;
  const own = [item.name, item.title, item.procedure].find((v) => typeof v === "string" && v) as string | undefined;
  return [tableLabel(table), pname, own && own !== pname ? own : undefined].filter(Boolean).join(" • ");
}

/** القيمة الحالية لحقل التعارض محليًا (exists=false: حُذف السجل) */
export function conflictCurrent(c: SyncConflict): { exists: boolean; value: unknown } {
  const slice = SLICES.find((s) => s.table === c.table);
  const cur = slice?.get().find((i) => i.id === c.itemId);
  return { exists: !!cur, value: c.kind ? undefined : cur?.[c.field] };
}

/** «استعمل الأخرى»: يضع قيمة الجهاز الآخر في السجل المحلي (تُرفع في المزامنة التالية). «أبقِ قيمتي»: يحذف التعارض فقط */
export function resolveConflict(c: SyncConflict, useTheirs: boolean): boolean {
  if (useTheirs) {
    const slice = SLICES.find((s) => s.table === c.table);
    const cur = slice?.get().find((i) => i.id === c.itemId);
    const plan = resolutionPlan(c, cur);
    if (!slice || !plan.ok) {
      useSyncConflicts.getState().remove(c.key);
      return false;
    }
    slice.merge(plan.ups, plan.rm);
  }
  useSyncConflicts.getState().remove(c.key);
  return true;
}

export function wipeLocal() {
  useSyncConflicts.getState().clear();
  usePlanner.getState().resetAll();
  useClinic.getState().resetAll();
  useExtras.getState().resetAll();
  useSettings.getState().reset();
  usePrayerLog.setState({ done: {} });
  // صور المرضى محلية فقط (لا سحابة): عند تبديل الحساب تُحذف مع بقية بيانات الجهاز (خصوصية الحساب السابق)
  void import("@/lib/patients/patientPhotos").then((m) => m.deleteAllPhotoFiles());
}

/** جدول لم يُنشأ بعد في قاعدة البيانات (ترحيل لم يُنفَّذ): نتخطاه بدل إيقاف كل المزامنة */
function isMissingTable(error: { code?: string; message?: string }): boolean {
  return error.code === "PGRST205" || error.code === "42P01" || /could not find the table/i.test(error.message ?? "");
}

async function pull(userId: string, snap: Snap, clinicId: string | null) {
  const pullMap = await readJSON<PullMap>(K.pull(userId), {});

  for (const slice of SLICES) {
    const clinicScoped = isClinicTable(slice.table);
    if (clinicScoped && !clinicId) continue;
    const key = skey(slice, clinicId);
    const last = pullMap[key] ?? "1970-01-01T00:00:00Z";
    let rows: PullRow[] = [];
    let missing = false;
    try {
      rows = await pullPages<PullRow>(async (after) => {
        let q = supabase.from(slice.table).select("id,data,deleted,updated_at");
        if (clinicScoped) q = q.eq("clinic_id", clinicId!);
        q = q.gte("updated_at", last);
        if (after) q = q.or(afterFilter(after));
        const { data, error } = await q.order("updated_at", { ascending: true }).order("id", { ascending: true }).limit(1000);
        if (error) throw error;
        return (data ?? []) as PullRow[];
      });
    } catch (e) {
      if (!isMissingTable(e as { code?: string; message?: string })) throw e;
      missing = true;
    }
    if (missing || !rows.length) continue;

    const local = new Map(slice.get().map((i) => [i.id, i]));
    const tableSnap = (snap[key] ??= {});
    const { ups, rm, conflicts } = planPull(rows, local, tableSnap, { singleton: slice.singleton, cloudWins: slice.singleton ? !!slice.cloudWins?.() : false });
    if (conflicts.length && !slice.singleton) {
      const scope = clinicScoped ? clinicId : null;
      useSyncConflicts.getState().add(
        conflicts.map((c) => ({
          key: conflictKey(slice.table, scope, c.id, c.field),
          table: slice.table,
          scope,
          itemId: c.id,
          field: c.field,
          label: itemLabel(slice.table, local.get(c.id) ?? (c.kind === "deleted-by-me" ? (c.theirs as Item) : undefined)),
          mine: c.kind ? undefined : c.mine,
          theirs: c.theirs,
          ...(c.kind ? { kind: c.kind } : {}),
          at: 0,
        })),
      );
    }
    if (ups.length || rm.length) slice.merge(ups, rm);
    pullMap[key] = rows[rows.length - 1].updated_at;
  }

  await AsyncStorage.setItem(K.pull(userId), JSON.stringify(pullMap));
}

async function push(userId: string, snap: Snap, clinicId: string | null) {
  for (const slice of SLICES) {
    const clinicScoped = isClinicTable(slice.table);
    if (clinicScoped && !clinicId) continue;
    if (slice.canPush && !slice.canPush()) continue;
    const key = skey(slice, clinicId);
    const tableSnap = (snap[key] ??= {});
    const current = new Map(slice.get().map((i) => [i.id, i]));
    // جداول العيادة: لا نرسل user_id (يبقى كاتب السجل الأصلي)؛ المفتاح (clinic_id, id)
    const owner = clinicScoped ? { clinic_id: clinicId } : { user_id: userId };
    const plan = planPush(current, tableSnap);
    const newSnap = plan.newSnap;
    const rows: Record<string, any>[] = plan.rows.map((r) => ({ ...owner, ...r }));
    if (!rows.length) continue;

    const ok = await sendRows(
      rows,
      async (chunk) => await supabase.from(slice.table).upsert(chunk, { onConflict: clinicScoped ? "clinic_id,id" : "user_id,id" }),
      { clinicScoped, isMissingTable },
    );
    if (!ok) continue;
    snap[key] = newSnap;
  }
}

/** قبل تحويل جداول العيادة إلى clinic_id كانت اللقطات بمفتاح الجدول فقط؛ تُنقل مرة واحدة إلى عيادة المستخدم الشخصية */
async function migrateLegacyKeys(userId: string, snap: Snap, clinicId: string) {
  const pm = await readJSON<PullMap>(K.pull(userId), {});
  let touched = false;
  for (const slice of SLICES) {
    if (!isClinicTable(slice.table)) continue;
    const nk = `${slice.table}@${clinicId}`;
    if (snap[slice.table] && !snap[nk]) {
      snap[nk] = snap[slice.table];
      touched = true;
    }
    if (pm[slice.table] && !pm[nk]) {
      pm[nk] = pm[slice.table];
      touched = true;
    }
    delete snap[slice.table];
    delete pm[slice.table];
  }
  if (touched) await AsyncStorage.setItem(K.pull(userId), JSON.stringify(pm));
}

/** يمسح بيانات عيادة معيّنة من الجهاز ولقطاتها (عند التبديل لعيادة أخرى أو الإزالة منها) */
export async function forgetClinicLocal(userId: string, clinicId: string) {
  useClinic.getState().resetAll();
  useExtras.getState().resetAll();
  useSyncConflicts.getState().dropScope(clinicId);
  // إعدادات العيادة (الاسم، الشعار، الدوام، العملة...) تخص العيادة السابقة: تُمسح لتحلّ محلها قيم العيادة الجديدة
  useSettings.setState(pickClinic(DEFAULT_SETTINGS) as never);
  const snap = await readJSON<Snap>(K.snap(userId), {}, true);
  const pm = await readJSON<PullMap>(K.pull(userId), {});
  for (const k of Object.keys(snap)) if (k.endsWith(`@${clinicId}`)) delete snap[k];
  for (const k of Object.keys(pm)) if (k.endsWith(`@${clinicId}`)) delete pm[k];
  secureStateStorage.setItem(K.snap(userId), JSON.stringify(snap));
  await flushSecure();
  await AsyncStorage.setItem(K.pull(userId), JSON.stringify(pm));
}

/** عدد السجلات المحلية التي لم تُرفع بعد (جديدة أو معدّلة أو محذوفة)، بنفس شروط push دون أي اتصال */
export async function countPending(userId: string, clinicId: string | null): Promise<number> {
  const snap = await readJSON<Snap>(K.snap(userId), {}, true);
  let n = 0;
  for (const slice of SLICES) {
    if (isClinicTable(slice.table) && !clinicId) continue;
    if (slice.canPush && !slice.canPush()) continue;
    const current = new Map(slice.get().map((i) => [i.id, i]));
    n += planPush(current, snap[skey(slice, clinicId)] ?? {}).rows.length;
  }
  return n;
}

let running = false;
let again = false;

/** سحب ثم رفع. آمنة للاستدعاء المتكرر. */
export async function syncAll(userId: string, clinicId: string | null = null, migrateLegacy = false): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    do {
      again = false;
      const snap = await readJSON<Snap>(K.snap(userId), {}, true);
      if (clinicId && migrateLegacy) await migrateLegacyKeys(userId, snap, clinicId);
      try {
        await pull(userId, snap, clinicId);
        const user = (await supabase.auth.getSession()).data.session?.user;
        await seedOwnerBrand(userId, user?.id === userId ? user.email : undefined, !!clinicId && canAccess(activeRole(), "clinic_settings", true));
        await push(userId, snap, clinicId);
      } finally {
        // نحفظ ما أُنجز حتى لو فشلت مرحلة لاحقة
        secureStateStorage.setItem(K.snap(userId), JSON.stringify(snap));
        await flushSecure();
      }
    } while (again);
  } finally {
    running = false;
  }
}
