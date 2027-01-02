// مدخل الويب (ويندوز) — المرحلة 1: بلا أدوات أندرويد، ومع بيانات تجريبية تُحمَّل عند أول فتح.
// تُحذف هذه البذرة في المرحلة 2 حين يصير الحفظ حقيقيًا على القرص.
import "expo-router/entry";
import { applyBackup } from "@/lib/backups/backup";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { makeDemoBackup } from "./scripts/demo-data";

const seed = () => {
  if (useClinic.getState().patients.length === 0) applyBackup(makeDemoBackup(40, 20261214, new Date()));
  if (!useSettings.getState().onboarded) useSettings.getState().update({ onboarded: true, clinicName: "عيادة تجريبية" });
};

// نبذر بعد انتهاء قراءة المخزنين، وقبل أن تفحص الواجهة حالة الإعداد الأول
for (const store of [useClinic, useSettings]) {
  const p = store.persist;
  if (p.hasHydrated()) seed();
  else p.onFinishHydration(seed);
}
