import AsyncStorage from "@react-native-async-storage/async-storage";
import { createJSONStorage, type PersistStorage } from "zustand/middleware";
import { secureStateStorage } from "@/lib/secureStore";
import { perfRecord } from "@/lib/perf";
import { shardPieces } from "@/lib/shardJson";

/**
 * طبقة التخزين الوحيدة في التطبيق.
 * حاليًا AsyncStorage. عند إضافة Supabase لاحقًا نغيّر هذا الملف فقط
 * (أو نضيف مزامنة فوقه) دون تعديل الشاشات.
 */
export const storage = createJSONStorage(() => AsyncStorage);

/** تخزين مشفّر (Keystore) لبيانات المرضى والمواعيد: المخطّط والعيادة وإضافاتها */
// لا نسلسل الحالة كلها إلى JSON عند كل set() (createJSONStorage يفعل ذلك فورًا): نؤجّل التسلسل إلى لحظة التفريغ المؤجَّل،
// فتتجمّع عشرات التغييرات (مزامنة، حفظ جلسة...) في تسلسل وتشفير واحد. الحالة غير قابلة للتغيير فاللقطة المحجوزة سليمة.
export const secureStorage: PersistStorage<any> = {
  getItem: async (name) => {
    const raw = await secureStateStorage.getItem(name);
    if (raw == null) return null;
    const t0 = Date.now();
    const parsed = JSON.parse(raw);
    const ms = Date.now() - t0;
    if (ms >= 30) perfRecord(`تحليل JSON ${name}`, ms, `${Math.round(raw.length / 1024)}ك`);
    return parsed;
  },
  // القوائم الطويلة تُقسَّم إلى قطع مشفّرة مستقلة (أقل من قطعتين = كتابة واحدة كالسابق)
  setItem: (name, value) => secureStateStorage.setItemPieces(name, () => shardPieces(value)),
  removeItem: (name) => secureStateStorage.removeItem(name),
};

export const STORAGE_KEYS = {
  planner: "dp.planner.v1",
  clinic: "dp.clinic.v1",
  settings: "dp.settings.v1",
  alarms: "dp.alarms.v1",
  countdowns: "dp.countdowns.v1",
} as const;
