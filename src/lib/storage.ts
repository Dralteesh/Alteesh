import AsyncStorage from "@react-native-async-storage/async-storage";
import { createJSONStorage, type PersistStorage } from "zustand/middleware";
import { secureStateStorage } from "@/lib/secureStore";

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
    return raw == null ? null : JSON.parse(raw);
  },
  setItem: (name, value) => secureStateStorage.setItemLazy(name, () => JSON.stringify(value)),
  removeItem: (name) => secureStateStorage.removeItem(name),
};

export const STORAGE_KEYS = {
  planner: "dp.planner.v1",
  clinic: "dp.clinic.v1",
  settings: "dp.settings.v1",
  alarms: "dp.alarms.v1",
  countdowns: "dp.countdowns.v1",
} as const;
