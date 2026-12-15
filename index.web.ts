// مدخل الويب (ويندوز): بلا أدوات أندرويد. بيانات تجريبية تُحمَّل مرة واحدة عند أول تشغيل ثم تبقى على القرص.
// تُحذف البذرة حين نتجاوز مرحلة التجارب (المرحلة 4: لا بيانات حقيقية قبل نجاح المزامنة).
import "expo-router/entry";
import { applyBackup } from "@/lib/backup";
import { kvGet, kvSet } from "@/lib/kvdb";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { makeDemoBackup } from "./scripts/demo-data";

const SEEDED = "dp.demo.seeded";
let started = false;
const seed = async () => {
  if (started) return;
  started = true;
  try {
    if (!(await kvGet(SEEDED)) && useClinic.getState().patients.length === 0) {
      applyBackup(makeDemoBackup(40, 20261214, new Date()));
      await kvSet(SEEDED, "1");
    }
  } catch (e) {
    console.log("[planner] seed failed", String(e));
  }
  if (!useSettings.getState().onboarded) useSettings.getState().update({ onboarded: true, clinicName: "عيادة تجريبية" });
  console.log(`[planner] patients=${useClinic.getState().patients.length}`);
};

// بعد انتهاء قراءة المخزنين، وقبل أن تفحص الواجهة حالة الإعداد الأول
let pending = 2;
for (const store of [useClinic, useSettings]) {
  const p = store.persist;
  const done = () => {
    if (--pending === 0) void seed();
  };
  if (p.hasHydrated()) done();
  else p.onFinishHydration(done);
}
