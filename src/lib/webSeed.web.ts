// ويندوز: بيانات تجريبية تُحمَّل مرة واحدة عند أول تشغيل ثم تبقى على القرص.
// موضعها هنا لا في index.web.ts لأن Metro لا يختار ملف المدخل حسب المنصة.
// تُحذف حين نتجاوز مرحلة التجارب (المرحلة 4: لا بيانات حقيقية قبل نجاح المزامنة).
import { applyBackup } from "@/lib/backup";
import { kvGet, kvSet } from "@/lib/kvdb";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { makeDemoBackup } from "../../scripts/demo-data";

const SEEDED = "dp.demo.seeded";
let started = false;
const seed = async () => {
  if (started) return;
  started = true;
  // أولًا وبشكل متزامن: الواجهة تفحص «الإعداد الأول» فور انتهاء القراءة ولا تنتظر أي await
  if (!useSettings.getState().onboarded) useSettings.getState().update({ onboarded: true, clinicName: "عيادة تجريبية" });
  try {
    if (!(await kvGet(SEEDED)) && useClinic.getState().patients.length === 0) {
      applyBackup(makeDemoBackup(40, 20261214, new Date()));
      await kvSet(SEEDED, "1");
    }
  } catch (e) {
    console.log("[planner] seed failed", String(e));
  }
  console.log(`[planner] patients=${useClinic.getState().patients.length}`);
};

// اختبار CI الشامل فقط: يكشف المتجر ليُدخل الاختبار مريضًا ويتحقق من بقائه
if ((globalThis as any).planner?.e2e) (globalThis as any).__planner = { useClinic };

let pending = 2;
for (const store of [useClinic, useSettings]) {
  const p = store.persist;
  const done = () => {
    if (--pending === 0) void seed();
  };
  if (p.hasHydrated()) done();
  else p.onFinishHydration(done);
}
