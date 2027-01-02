import { create } from "zustand";
import { persist } from "zustand/middleware";
import { secureStorage } from "@/lib/data/storage";
import { mergeConflictLog, type SyncConflict } from "@/lib/sync/syncConflictLog";

/** سجل تعارضات المزامنة لهذا الجهاز فقط: يحوي قيم بيانات مرضى فيُحفظ مشفّرًا ولا يُزامَن ولا يدخل النسخ الاحتياطي */
type State = {
  items: SyncConflict[];
  add: (incoming: SyncConflict[]) => void;
  remove: (key: string) => void;
  dropScope: (scope: string) => void;
  clear: () => void;
};

export const useSyncConflicts = create<State>()(
  persist(
    (set) => ({
      items: [],
      add: (incoming) => set((s) => ({ items: mergeConflictLog(s.items, incoming, Date.now()) })),
      remove: (key) => set((s) => ({ items: s.items.filter((c) => c.key !== key) })),
      dropScope: (scope) => set((s) => ({ items: s.items.filter((c) => c.scope !== scope) })),
      clear: () => set({ items: [] }),
    }),
    { name: "dp.syncConflicts.v1", storage: secureStorage, partialize: (s) => ({ items: s.items }) },
  ),
);
