import { create } from "zustand";
import { persist } from "zustand/middleware";
import { secureStorage } from "@/lib/data/storage";
import { cleanPhotoMeta, type PatientPhoto, type PhotoKind } from "@/lib/patients/photoModel";

/**
 * وصف صور المرضى (البيانات الوصفية فقط، مشفّرة عبر secureStorage). ملفات الصور نفسها في lib/patients/patientPhotos.ts.
 * لا تُزامَن مع السحابة ولا تدخل النسخة الاحتياطية العادية (حجمها)، ولها نسخة مستقلة: lib/backups/photoBackup.ts.
 */
type State = {
  photos: PatientPhoto[];
  add: (p: PatientPhoto) => void;
  addMany: (ps: PatientPhoto[]) => void;
  update: (id: string, patch: Partial<Pick<PatientPhoto, "kind" | "takenAt" | "sessionId" | "tooth" | "caption" | "type">>) => void;
  remove: (id: string) => void;
  removeMany: (ids: string[]) => void;
  resetAll: () => void;
};

export const usePatientPhotos = create<State>()(
  persist(
    (set) => ({
      photos: [],
      add: (p) => set((s) => (s.photos.some((x) => x.id === p.id) ? s : { photos: [...s.photos, p] })),
      addMany: (ps) =>
        set((s) => {
          const have = new Set(s.photos.map((x) => x.id));
          const fresh = ps.filter((p) => !have.has(p.id));
          return fresh.length ? { photos: [...s.photos, ...fresh] } : s;
        }),
      update: (id, patch) =>
        set((s) => ({
          photos: s.photos.map((p) => (p.id === id ? { ...p, ...patch, ...cleanPhotoMeta({ tooth: "tooth" in patch ? patch.tooth : p.tooth, caption: "caption" in patch ? patch.caption : p.caption }) } : p)),
        })),
      remove: (id) => set((s) => ({ photos: s.photos.filter((p) => p.id !== id) })),
      removeMany: (ids) => {
        const gone = new Set(ids);
        set((s) => ({ photos: s.photos.filter((p) => !gone.has(p.id)) }));
      },
      resetAll: () => set({ photos: [] }),
    }),
    { name: "dp.patientPhotos.v1", storage: secureStorage, partialize: (s) => ({ photos: s.photos }) },
  ),
);

export type { PatientPhoto, PhotoKind };
