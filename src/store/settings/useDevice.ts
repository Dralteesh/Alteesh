import { create } from "zustand";
import { persist } from "zustand/middleware";
import { storage } from "@/lib/data/storage";

/** إعدادات خاصة بهذا الجهاز فقط (لا تُزامَن مع السحابة): قفل التطبيق وآخر نسخة احتياطية */
type DeviceState = {
  lockEnabled: boolean;
  lastBackupAt?: number;
  /** يوم المزامنة الأسبوعية التلقائية (0 = الأحد)، وغير محدد = متوقفة */
  autoSyncDay?: number;
  lastAutoSyncAt?: number;
  /** آخر نسخة صور مستقلة ناجحة (lib/patients/patientPhotos.ts) */
  lastPhotoBackupAt?: number;
  /** وضع الخصوصية: إخفاء الأرقام المالية في الرئيسية والمالية والخطط (لهذا الجهاز فقط) */
  hideMoney?: boolean;
  /** منع لقطات الشاشة في شاشات العيادة والمال (الافتراضي: مفعّل) */
  secureScreens?: boolean;
  /** إخفاء أسماء المرضى والذمم من إشعارات العيادة على شاشة القفل (الافتراضي: مفعّل) */
  hideClinicOnLock?: boolean;
  /** مدة الغياب بالثواني قبل أن يُطلب القفل ثانية (0 = فورًا). الافتراضي 30 */
  lockDelaySec?: number;
  /** خطوات الإعداد الأولي التي اختار المستخدم «أكمل لاحقًا» فيها (work|prayer|ui|app) — تظهر بطاقة «أكمل إعدادك» في الرئيسية */
  onboardLater?: string[];
  /** وضع المطوّر: يُظهر بطاقة «قياس الأداء» في الأمان والنسخ (ضغط مطوّل على عنوان النسخة الاحتياطية) */
  perfDev?: boolean;
  /** آخر رقم إصدار من «دليل الميزات» رآه هذا الجهاز (lib/guide/featureGuide.ts). 0/غير موجود = لم يرَ الجولة بعد */
  guideSeen?: number;
  set: (patch: Partial<Pick<DeviceState, "lockEnabled" | "lockDelaySec" | "lastBackupAt" | "lastPhotoBackupAt" | "hideMoney" | "secureScreens" | "hideClinicOnLock" | "onboardLater" | "perfDev" | "guideSeen" | "autoSyncDay" | "lastAutoSyncAt">>) => void;
};

export const useDevice = create<DeviceState>()(
  persist(
    (set) => ({
      lockEnabled: false,
      set: (patch) => set(patch),
    }),
    {
      name: "dp.device.v1",
      storage,
      partialize: (s) => ({ lockEnabled: s.lockEnabled, lockDelaySec: s.lockDelaySec, lastBackupAt: s.lastBackupAt, lastPhotoBackupAt: s.lastPhotoBackupAt, hideMoney: s.hideMoney, secureScreens: s.secureScreens, hideClinicOnLock: s.hideClinicOnLock, onboardLater: s.onboardLater, perfDev: s.perfDev, guideSeen: s.guideSeen, autoSyncDay: s.autoSyncDay, lastAutoSyncAt: s.lastAutoSyncAt }),
    },
  ),
);
