/**
 * B15: البيانات القديمة لا تضيع عند التحديث. npx --yes tsx scripts/tests/backups/test-migrate-old.ts
 * (1) ترحيل ربط الأسنان على بيانات قديمة (التخزين مستبدَل بذاكرة). (2) استعادة نسخة قديمة بلا الأقسام المضافة لاحقًا.
 */
import Module from "module";
import { parseBackup, restorePatches } from "../../../src/lib/backups/backupFormat";

const disk = new Map<string, string>();
const secure = new Map<string, string>();
let corrupt = false;
let failFlush = false;
let state: any;
const mocks: Record<string, unknown> = {
  "@react-native-async-storage/async-storage": {
    __esModule: true,
    default: { getItem: async (k: string) => disk.get(k) ?? null, setItem: async (k: string, v: string) => void disk.set(k, v) },
  },
  "@/lib/data/secureStore": {
    flushSecure: async () => { if (failFlush) throw new Error("disk full"); },
    peekSecure: async (k: string) => secure.get(k) ?? null,
    secureStateStorage: { setItem: (k: string, v: string) => void secure.set(k, corrupt ? v.slice(0, -1) : v) },
  },
  "@/lib/data/storage": { STORAGE_KEYS: { clinic: "dp.clinic.v1" } },
  "@/store/clinic/useClinic": { useClinic: { setState: (f: (s: any) => any) => (state = { ...state, ...f(state) }) } },
};
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  return req in mocks ? mocks[req] : origLoad.call(this, req, ...rest);
};
const { runClinicLinkMigration, PRE_LINK_BACKUP_KEY } = require("../../../src/lib/data/migrateClinic");

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};

const items = [
  { id: "i1", procedure: "حشوة", tooth: "16، 17", cost: 100, done: false },
  { id: "i2", procedure: "تاج", tooth: "الفك العلوي", cost: 200, done: true },
  { id: "i3", procedure: "قلع", tooth: "11", teeth: ["21"], cost: 50, done: false },
];
const old = () => ({ plans: [{ id: "pl1", patientId: "p1", items: structuredClone(items) }], payments: [{ id: "y1", patientId: "p1", amount: 70 }] });
const reset = () => {
  disk.clear(); secure.clear(); corrupt = false; failFlush = false;
  state = old();
  secure.set("dp.clinic.v1", JSON.stringify({ state: old(), version: 0 }));
};

(async () => {
  reset();
  await runClinicLinkMigration();
  const it = state.plans[0].items;
  ok("نسخة ما قبل الترحيل مطابقة للأصل", secure.get(PRE_LINK_BACKUP_KEY) === secure.get("dp.clinic.v1"));
  ok("السن النصّي يصير قائمة", it[0].teeth.join() === "16,17" && it[0].tooth === "16، 17");
  ok("النص غير الرقمي يبقى كما هو", it[1].tooth === "الفك العلوي" && it[1].teeth.length === 0);
  ok("القائمة الموجودة لا تُغيَّر", it[2].teeth.join() === "21");
  ok("الكلفة والإنجاز والدفعات كما هي", it.map((x: any) => `${x.cost}:${x.done}`).join() === "100:false,200:true,50:false" && state.payments[0].amount === 70);

  state = old();
  await runClinicLinkMigration();
  ok("لا يتكرر الترحيل", state.plans[0].items[0].teeth === undefined);

  reset(); corrupt = true;
  await runClinicLinkMigration();
  ok("نسخة احتياطية غير مطابقة ← لا ترحيل", state.plans[0].items[0].teeth === undefined && disk.size === 0);

  reset(); failFlush = true;
  await runClinicLinkMigration();
  ok("فشل الكتابة ← لا ترحيل ويُعاد لاحقًا", state.plans[0].items[0].teeth === undefined && disk.size === 0);

  // نسخة احتياطية قديمة: بلا extras ولا sleep
  const parsed = parseBackup(JSON.stringify({
    app: "dentist-planner", version: 1, exportedAt: "2026-01-01T00:00:00.000Z",
    data: { planner: {}, clinic: { patients: [{ id: "p1", name: "مريض" }], payments: old().payments, plans: old().plans }, alarms: [], settings: {} },
  }));
  ok("النسخة القديمة تُقبل", parsed.ok);
  if (parsed.ok) {
    const r: any = restorePatches(parsed.backup, []);
    ok("المرضى والمال والخطط كما في النسخة", r.clinic.patients.length === 1 && r.clinic.payments[0].amount === 70 && JSON.stringify(r.clinic.plans) === JSON.stringify(old().plans));
    ok("الأقسام الأحدث فارغة، وسجل النوم لا يُمس", r.extras.installPlans.length === 0 && r.sleep === undefined);
  }
  if (failed) process.exit(1);
})();
