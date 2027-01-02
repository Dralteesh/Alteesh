import { create } from "zustand";
import { persist } from "zustand/middleware";
import { secureStorage } from "@/lib/data/storage";
import type { AlertFlag } from "@/types";

/** مسودة مريض جديد غير محفوظ: تُخزَّن مشفّرة (secureStorage) مثل مسودة الموعد، وتُمسح عند الحفظ */
export type PatientDraft = {
  savedAt: number;
  name: string;
  phone: string;
  gender?: "male" | "female";
  birthYear: string;
  alerts: string;
  flags: AlertFlag[];
  notes: string;
  tags: string;
};

type State = {
  draft: PatientDraft | null;
  setDraft: (d: PatientDraft) => void;
  clearDraft: () => void;
};

export const usePatientDraft = create<State>()(
  persist(
    (set) => ({
      draft: null,
      setDraft: (draft) => set({ draft }),
      clearDraft: () => set({ draft: null }),
    }),
    { name: "dp.patientDraft.v1", storage: secureStorage, partialize: (s) => ({ draft: s.draft }) },
  ),
);
