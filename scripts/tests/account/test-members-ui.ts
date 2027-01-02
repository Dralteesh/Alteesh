/**
 * الأعضاء والتعارضات والحساب (B06): npx --yes tsx scripts/tests/account/test-members-ui.ts
 * المنطق الحقيقي على متاجر حقيقية، مع خادم وتخزين وهميين. لا يرسم الشاشات ولا يلمس الشبكة.
 */
import Module from "module";
import { readFileSync } from "fs";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

// ── البدائل ──
const mem = new Map<string, string>();
const kv = {
  getItem: async (k: string) => mem.get(k) ?? null,
  setItem: async (k: string, v: string) => void mem.set(k, v),
  removeItem: async (k: string) => void mem.delete(k),
};
const syncMem = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };

const server = {
  members: [] as any[],
  grants: { data: [] as any[], error: null as any },
  loadError: null as any,
  rpc: [] as [string, any][],
  signOuts: 0,
};
let authListener: (e: string, s: unknown) => void = () => {};
const query = (table: string) => {
  const res = () => (table === "clinic_members" ? { data: server.members, error: server.loadError } : table === "clinic_member_grants" ? server.grants : { data: [], error: new Error("offline") });
  const q: any = { then: (ok: any, no: any) => Promise.resolve(res()).then(ok, no) };
  for (const m of ["select", "eq", "gte", "gt", "order", "limit", "range", "in", "upsert", "update"]) q[m] = () => q;
  return q;
};
const supabase = {
  from: query,
  rpc: async (fn: string, args: any) => {
    server.rpc.push([fn, args]);
    if (fn === "create_clinic") server.members = [row("new", "owner", "u1")];
    return { data: "CODE123", error: null };
  },
  auth: {
    signOut: async () => void server.signOuts++,
    getSession: async () => ({ data: { session: { user: { id: "u1" } } } }),
    onAuthStateChange: (cb: typeof authListener) => ((authListener = cb), { data: { subscription: { unsubscribe() {} } } }),
  },
};
let alertButtons: { text: string; onPress?: () => unknown }[] = [];

const stub: any = new Proxy(function () {}, { get: (_t, k) => (k === "__esModule" ? true : k === "then" ? undefined : stub), apply: () => stub, construct: () => stub });
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  if (/lib[\\/]data[\\/]storage$/.test(req)) {
    const { createJSONStorage } = origLoad.call(this, "zustand/middleware", ...rest);
    const st = createJSONStorage(() => syncMem);
    return { storage: st, secureStorage: st, secureStateStorage: syncMem, flushSecure: async () => {}, readJSON: async (k: string, d: unknown) => (mem.has(k) ? JSON.parse(mem.get(k)!) : d), STORAGE_KEYS: { planner: "p", clinic: "c", settings: "s", alarms: "a", countdowns: "cd" } };
  }
  if (/lib[\\/]sync[\\/]supabase$/.test(req)) return { supabase };
  if (/lib[\\/]data[\\/]secureStore$/.test(req)) return { secureStateStorage: syncMem, flushSecure: async () => {} };
  if (req === "@react-native-async-storage/async-storage") return { __esModule: true, default: kv };
  if (req === "react-native") return { Alert: { alert: (_t: string, _m: string, b: typeof alertButtons) => (alertButtons = b) }, Platform: { OS: "android", select: (o: any) => o.android ?? o.default } };
  if (/patientPhotos$/.test(req) && !/usePatientPhotos$/.test(req)) return { deleteAllPhotoFiles: async () => {} };
  if (/lib[\\/](forecast[\\/]weather|islamic[\\/]prayer)$/.test(req)) return { DEFAULT_CITY: {}, setCity: () => {} };
  if (/store[\\/](settings[\\/]useDevice|personal[\\/]useWeather)$/.test(req)) return { useDevice: {}, useWeather: {} };
  // أي مكتبة جهاز أخرى: بديل أصم
  if (/^(expo($|-)|@expo\/|react-native-)/.test(req)) return stub;
  return origLoad.call(this, req, ...rest);
};

const row = (id: string, role: string, owner: string) => ({ clinic_id: id, role, clinics: { id, name: id, owner_id: owner } });

const { useOrg, createInvite, orgError, getLocalClinic, setLocalClinic } = require("../../../src/lib/account/clinicOrg");
const { canAccess } = require("../../../src/lib/account/permissions");
const { friendlyAuthError } = require("../../../src/lib/account/authErrors");
const { visibleConflicts, conflictKey, DELETE_FIELD } = require("../../../src/lib/sync/syncConflictLog");
const { resolveConflict, getOwner, setOwner } = require("../../../src/lib/sync/cloudSync");
const { runSync, switchClinic } = require("../../../src/lib/sync/syncRunner");
const { claimDevice } = require("../../../src/lib/account/onboardingActions");
const { useClinic } = require("../../../src/store/clinic/useClinic");
const { useSyncConflicts } = require("../../../src/store/account/useSyncConflicts");
const { useAuth } = require("../../../src/store/account/useAuth");

const tick = () => new Promise((r) => setTimeout(r, 20));
const patients = () => useClinic.getState().patients;
const seed = () => useClinic.setState({ patients: [{ id: "p1", name: "سامر", phone: "111", notes: "هنا" }] });
const conflict = (field: string, theirs: unknown, more: object = {}) => ({ key: conflictKey("clinic_patients", "c1", "p1", field), table: "clinic_patients", scope: "c1", itemId: "p1", field, label: "مريض", mine: "111", theirs, at: Date.now(), ...more });
const log = (c: unknown) => useSyncConflicts.setState({ items: [c] });
const left = () => useSyncConflicts.getState().items.length;

(async () => {
  // ── الوضع المحلي بلا حساب ──
  eq("بلا حساب: لا عيادة نشطة", useOrg.getState().active(), null);
  eq("بلا حساب: كل شيء مسموح", canAccess(null, "clinic_payments", true), true);

  // ── الأدوار والتخصيص ──
  server.members = [row("c1", "secretary", "boss")];
  server.grants = { data: [{ clinic_id: "c1", grants: { payments: 1, bogus: 2 } }], error: null };
  await useOrg.getState().load("u1", true);
  const sec = useOrg.getState().active();
  eq("الدور يُقرأ", sec.role, "secretary");
  eq("التخصيص: يرى الدفعات ولا يعدّلها، والمجهول يُهمل", [canAccess(sec, "clinic_payments"), canAccess(sec, "clinic_payments", true), sec.grants], [true, false, { payments: 1 }]);
  server.grants = { data: null as any, error: new Error("no table") };
  await useOrg.getState().load("u1", true);
  eq("فشل قراءة التخصيص = قالب الدور", useOrg.getState().active().grants, {});
  server.loadError = new Error("network");
  await useOrg.getState().load("u1", true).catch(() => {});
  eq("انقطاع الشبكة لا يمحو الدور المحمَّل", useOrg.getState().active()?.id, "c1");
  server.loadError = null;
  await createInvite("c1", "nurse");
  eq("دعوة بلا تخصيص لا ترسله", "member_grants" in server.rpc.at(-1)![1], false);
  eq("رسالة رمز منتهٍ عربية", orgError(new Error("invalid or expired invite")).includes("رمز الدعوة"), true);
  useOrg.getState().reset();
  server.members = [];
  await useOrg.getState().load("u1", true);
  eq("حساب بلا عيادة تُنشأ له واحدة", useOrg.getState().active()?.role, "owner");

  // ── عرض التعارضات ──
  const list = [conflict("phone", "222"), conflict("name", "x", { key: "other", scope: "c2" }), conflict("amount", 5, { key: "pay", table: "clinic_payments" }), conflict("title", "t", { key: "mine", table: "planner_notes", scope: null })];
  const keys = (who: unknown) => visibleConflicts(list, who).map((c: any) => c.key);
  eq("المساعد لا يرى تعارض الدفعات ولا عيادة أخرى", keys({ id: "c1", role: "assistant", grants: {} }), [list[0].key, "mine"]);
  eq("بلا حساب: الشخصية فقط", keys(null), ["mine"]);

  // ── حلّ التعارضات بلا فقد بيانات ──
  seed(); log(conflict("phone", "222"));
  resolveConflict(useSyncConflicts.getState().items[0], false);
  eq("أبقِ قيمتي: السجل كما هو", [patients()[0].phone, left()], ["111", 0]);
  seed(); log(conflict("phone", "222"));
  resolveConflict(useSyncConflicts.getState().items[0], true);
  eq("استعمل الأخرى: يتغيّر الحقل وحده", [patients()[0].phone, patients()[0].name, patients()[0].notes], ["222", "سامر", "هنا"]);
  useClinic.setState({ patients: [] }); log(conflict("phone", "222"));
  eq("سجل محذوف: لا يُعاد ناقصًا", [resolveConflict(conflict("phone", "222"), true), patients().length], [false, 0]);
  const del = conflict(DELETE_FIELD, { id: "p1", name: "سامر", phone: "333" }, { kind: "deleted-by-me" });
  log(del); resolveConflict(del, true);
  eq("حذفته هنا: «استرجعه» يعيد السجل كاملًا", [patients()[0]?.name, patients()[0]?.phone], ["سامر", "333"]);
  const gone = conflict(DELETE_FIELD, undefined, { kind: "deleted-by-them" });
  seed(); log(gone); resolveConflict(gone, false);
  eq("حذفه الآخر: «أبقِ السجل»", patients().length, 1);
  log(gone); resolveConflict(gone, true);
  eq("حذفه الآخر: «احذفه»", patients().length, 0);

  // ── الحساب: انتهاء الجلسة والمزامنة الفاشلة ──
  seed(); log(conflict("phone", "222"));
  useAuth.getState().init();
  await tick();
  authListener("SIGNED_OUT", null);
  eq("خروج/انتهاء جلسة: البيانات والتعارضات باقية", [useAuth.getState().session, patients().length, left()], [null, 1, 1]);
  server.members = [row("c1", "owner", "u1"), row("c2", "owner", "u1")];
  await kv.setItem("dp.cloud.clinic.active", "c1");
  useOrg.getState().reset();
  await useOrg.getState().load("u1", true);
  await setLocalClinic("c1");
  const switched = await switchClinic("u1", "c2").then(() => true, () => false);
  eq("تعذّر الرفع: لا تبديل ولا مسح", [switched, useOrg.getState().activeId, patients().length], [false, "c1", 1]);
  server.loadError = new Error("JWT expired");
  const synced = await runSync("u1", true).then(() => true, () => false);
  eq("جلسة منتهية: المزامنة تفشل ولا تمسح", [synced, patients().length, await getLocalClinic()], [false, 1, "c1"]);
  server.loadError = null;
  eq("خطأ الدخول برسالة عربية", friendlyAuthError(new Error("Invalid login credentials")), "البريد أو كلمة المرور غير صحيحة.");

  // ── دخول حساب مختلف على الجهاز ──
  await setOwner("u1");
  let p = claimDevice("u2");
  await tick();
  alertButtons[0].onPress!();
  eq("إلغاء: خروج ولا مسح والمالك كما هو", [await p, server.signOuts, patients().length, await getOwner()], [false, 1, 1, "u1"]);
  server.members = [row("c9", "owner", "u2")];
  p = claimDevice("u2");
  await tick();
  alertButtons[1].onPress!();
  await p;
  eq("متابعة: تُمسح بيانات الحساب السابق", [patients().length, left(), await getOwner()], [0, 0, "u2"]);

  // ── حرّاس الشاشات ──
  const src = (f: string) => readFileSync(`${__dirname}/../../../src/${f}`, "utf8");
  const account = src("app/account.tsx");
  eq("شاشة الحساب تسأل قبل المسح", account.indexOf("owner !== userId") > 0 && account.indexOf('"حساب مختلف"') < account.indexOf("wipeLocal();"), true);
  eq("المزامنة التلقائية لا تعمل لحساب غير مالك الجهاز", src("components/app/CloudSync.tsx").includes("(await getOwner()) !== userId"), true);
  eq("التخصيص للمالك فقط", src("app/clinic-members.tsx").includes('isOwner && m.role !== "owner"'), true);

  console.log(failed ? `\n${failed} إخفاق` : "\nكل الاختبارات نجحت");
  process.exit(failed ? 1 : 0);
})();
