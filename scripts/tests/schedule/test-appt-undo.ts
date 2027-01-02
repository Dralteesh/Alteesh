/**
 * «تراجع» عن تأجيل/إلغاء الموعد على المتجر الحقيقي (zustand) بتخزين في الذاكرة:
 * npx --yes tsx scripts/tests/schedule/test-appt-undo.ts
 * يثبت أن التراجع يعيد الحالة ووقتي الكرسي كما كانا، وأنه لا يمسّ موعدًا آخر.
 */
import Module from "module";

const mem = new Map<string, string>();
const memStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  if (req === "@/lib/data/storage" || /lib[\\/]data[\\/]storage$/.test(req)) {
    const { createJSONStorage } = origLoad.call(this, "zustand/middleware", ...rest.slice(0));
    const st = createJSONStorage(() => memStorage);
    return { storage: st, secureStorage: st, STORAGE_KEYS: { planner: "p", clinic: "c", settings: "s", alarms: "a", countdowns: "cd", places: "pl" } };
  }
  if (req === "@/lib/platform/haptics" || /lib[\\/]platform[\\/]haptics$/.test(req)) return { warn: () => {}, tap: () => {}, select: () => {}, success: () => {} };
  // متجرا المهام والأماكن لا علاقة لهما بالمواعيد (والأخير يحتاج مكتبة موقع الهاتف)
  if (/store[\\/](usePlaces|personal[\\/]usePlanner)$/.test(req)) return { usePlaces: { getState: () => ({}), setState: () => {} }, usePlanner: { getState: () => ({}), setState: () => {} } };
  return origLoad.call(this, req, ...rest);
};
const { setApptStatusWithUndo, showApptUndo } = require("../../../src/lib/common/undoDelete");
const { useClinic } = require("../../../src/store/clinic/useClinic");
const { useToast } = require("../../../src/store/ui/useToast");

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const A = (id: string) => useClinic.getState().appointments.find((a: { id: string }) => a.id === id);
const base = { patientId: "p1", date: "2026-12-20", startTime: "10:00", durationMin: 30, procedure: "حشوة", createdAt: 1 };
const reset = () =>
  useClinic.setState({
    appointments: [
      { ...base, id: "a1", status: "arrived", startedAt: 1000 },
      { ...base, id: "a2", status: "scheduled", startTime: "11:00" },
    ],
  });

// 1) التأجيل ثم «تراجع» يعيد الحالة ووقت البدء
reset();
setApptStatusWithUndo("a1", "postponed", "أُجِّل الموعد");
eq("التأجيل غيّر الحالة", A("a1").status, "postponed");
eq("التأجيل مسح وقت البدء (سلوك قائم)", A("a1").startedAt, undefined);
const t1 = useToast.getState().current;
eq("ظهر إشعار «تراجع»", [t1?.text, t1?.action?.label], ["أُجِّل الموعد", "تراجع"]);
t1.action.onPress();
eq("التراجع أعاد الحالة", A("a1").status, "arrived");
eq("التراجع أعاد وقت البدء", A("a1").startedAt, 1000);
eq("لم يُمَسّ موعد آخر", A("a2").status, "scheduled");

// 2) الحالة نفسها ← لا إشعار
reset();
useToast.getState().hide();
setApptStatusWithUndo("a2", "scheduled", "x");
eq("حالة لم تتغير ← لا إشعار", useToast.getState().current, null);

// 3) موعد غير موجود ← لا أثر ولا خطأ
setApptStatusWithUndo("nope", "postponed", "x");
eq("موعد غير موجود ← لا إشعار", useToast.getState().current, null);

// 4) الإلغاء من النموذج (showApptUndo) ثم تراجع
reset();
const prev = { id: "a2", status: "scheduled" as const, startedAt: undefined, endedAt: undefined };
useClinic.getState().updateAppointment("a2", { status: "cancelled" });
showApptUndo(prev, "أُلغي الموعد");
eq("الإلغاء مطبَّق", A("a2").status, "cancelled");
useToast.getState().current.action.onPress();
eq("التراجع عن الإلغاء", A("a2").status, "scheduled");

// 5) التراجع بعد حذف الموعد ← لا يعيد إنشاءه ولا يرمي
reset();
setApptStatusWithUndo("a1", "cancelled", "أُلغي");
const undo = useToast.getState().current.action.onPress;
useClinic.getState().removeAppointment("a1");
undo();
eq("موعد محذوف لا يُعاد بالتراجع", A("a1"), undefined);

console.log(failed ? `\n${failed} فشل` : "\nكل الفحوص نجحت");
process.exit(failed ? 1 : 0);
