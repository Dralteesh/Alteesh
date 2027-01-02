/**
 * G3: مستخدم جديد من أول فتح حتى أول موعد على المتاجر الحقيقية (تخزين في الذاكرة).
 * تشغيل: npx --yes tsx scripts/tests/account/test-first-run.ts
 * يثبت: العيادة تبدأ فارغة، الإعداد يُحفظ، أول مريض وأول موعد يظهران في «اليوم»، ولا شيء يُحجز مرتين عند الإعادة.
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
    return { storage: st, secureStorage: st, STORAGE_KEYS: { planner: "p", clinic: "c", settings: "s", alarms: "a", countdowns: "cd" } };
  }
  return origLoad.call(this, req, ...rest);
};
const { useClinic } = require("../../../src/store/clinic/useClinic");
const { useSettings } = require("../../../src/store/settings/useSettings");
const { appointmentsOn } = require("../../../src/lib/patients/followups");

let fail = 0;
const ok = (c: boolean, m: string) => {
  if (!c) { fail++; console.log("✗ " + m); }
};

const today = new Date().toISOString().slice(0, 10);

// 1) أول فتح: لا إعداد ولا مرضى ولا مواعيد
ok(useSettings.getState().onboarded === false, "أول فتح: الإعداد لم يكتمل");
ok(useClinic.getState().patients.length === 0 && useClinic.getState().appointments.length === 0, "أول فتح: العيادة فارغة (لا بيانات تجريبية)");
ok(appointmentsOn(useClinic.getState().appointments, today).length === 0, "اليوم فارغ قبل أي موعد");

// 2) إنهاء الإعداد
useSettings.getState().update({ onboarded: true, clinicName: "عيادتي" });
ok(useSettings.getState().onboarded === true && useSettings.getState().clinicName === "عيادتي", "الإعداد يُحفظ: الاسم واكتمال الإعداد");

// 3) أول مريض وأول موعد
const pid = useClinic.getState().addPatient({ name: "مريض أول", phone: "0910000000" });
ok(typeof pid === "string" && pid.length > 0, "أول مريض يأخذ معرّفًا");
const aid = useClinic.getState().addAppointment({ patientId: pid, date: today, startTime: "10:00", durationMin: 30, procedure: "كشف" });
const todays = appointmentsOn(useClinic.getState().appointments, today);
ok(todays.length === 1 && todays[0].id === aid && todays[0].patientId === pid, "أول موعد يظهر في «اليوم» مربوطًا بالمريض");
ok(todays[0].status === "scheduled", "الموعد الجديد بحالة «مجدول»");

// 4) موعد ثانٍ لا يمسح الأول ويُرتَّب بالوقت
useClinic.getState().addAppointment({ patientId: pid, date: today, startTime: "09:00", durationMin: 30, procedure: "تنظيف" });
const two = appointmentsOn(useClinic.getState().appointments, today);
ok(two.length === 2 && two[0].startTime === "09:00" && two[1].id === aid, "موعد ثانٍ: الاثنان موجودان ومرتبان بالوقت");

// 5) إعادة ضبط الإعداد (فتح الإعداد ثانيةً) لا تمسح بيانات العيادة
useSettings.getState().update({ onboarded: false });
useSettings.getState().update({ onboarded: true });
ok(useClinic.getState().patients.length === 1 && useClinic.getState().appointments.length === 2, "إعادة الإعداد لا تمسح المرضى ولا المواعيد");

if (fail) {
  console.log(`\n${fail} فحصًا فشل`);
  process.exit(1);
}
console.log("✓ test-first-run: كل الفحوص نجحت");
