// ويندوز: البيانات التجريبية لوضعي اللقطات والاختبار الآلي (CI) فقط. المستخدم العادي يبدأ بعيادة فارغة عبر شاشة الإعداد الأول.
// موضعها هنا لا في index.web.ts لأن Metro لا يختار ملف المدخل حسب المنصة.
import { applyBackup } from "@/lib/backups/backup";
import { kvGet, kvRemove, kvSet } from "@/lib/data/kvdb";
import { wipeLocal } from "@/lib/sync/cloudSync";
import { flushSecure } from "@/lib/data/secureStore";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { usePlanner } from "@/store/personal/usePlanner";
import { useSettings } from "@/store/settings/useSettings";
import { makeDemoBackup } from "../../../scripts/demo-data";

// شريط التحديث (web-pwa/register.js) يفرّغ الكتابات المؤجَّلة قبل إعادة التحميل
(globalThis as any).__dpFlush = flushSecure;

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
      await flushSecure(); // العلامة بعد وصول البيانات إلى القرص، لا قبلها
      await kvSet(SEEDED, "1");
    }
  } catch (e) {
    console.log("[planner] seed failed", String(e));
  }
  console.log(`[planner] patients=${useClinic.getState().patients.length}`);
};

const planner = (globalThis as any).planner;
// اختبار CI الشامل فقط: يكشف المتجر ليُدخل الاختبار مريضًا ويتحقق من بقائه
if (planner?.e2e) (globalThis as any).__planner = { useClinic };

// نسخة الويب التجريبية (آيفون): يضبطها scripts/build-web-trial.sh وحده
const webTrial = process.env.EXPO_PUBLIC_WEB_TRIAL === "1";

// البذر لوضعي CI ولنسخة الويب التجريبية فقط: الاستعمال العادي لا يُحمَّل فيه أي بيانات تجريبية
if ((planner?.shot || planner?.e2e || webTrial) && !planner?.fresh) {
  let pending = 2;
  for (const store of [useClinic, useSettings]) {
    const p = store.persist;
    const done = () => {
      if (--pending === 0) void seed();
    };
    if (p.hasHydrated()) done();
    else p.onFinishHydration(done);
  }
}

// نسخة المزامنة (المرحلة 4): بيانات الرابط التجريبي الوهمية تُمسح قبل أي دخول، كي لا تُرفع إلى حساب حقيقي
if (process.env.EXPO_PUBLIC_WEB_SYNC === "1") {
  const drop = async () => {
    if (!(await kvGet(SEEDED))) return;
    wipeLocal();
    await flushSecure();
    await kvRemove(SEEDED);
  };
  let pending = 4;
  for (const store of [useClinic, useSettings, useExtras, usePlanner]) {
    const p = store.persist;
    const done = () => {
      if (--pending === 0) void drop().catch((e) => console.log("[planner] demo wipe failed", String(e)));
    };
    if (p.hasHydrated()) done();
    else p.onFinishHydration(done);
  }
}
