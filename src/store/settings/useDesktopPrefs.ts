import { create } from "zustand";
import { persist } from "zustand/middleware";
import { storage } from "@/lib/data/storage";

/** تفضيلات واجهة ويندوز (غير سريرية): طيّ الشريط الجانبي. لا بيانات مرضى هنا. */
type State = { collapsed: boolean; setCollapsed: (v: boolean) => void; toggle: () => void };

export const useDesktopPrefs = create<State>()(
  persist(
    (set) => ({
      collapsed: false,
      setCollapsed: (collapsed) => set({ collapsed }),
      toggle: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    { name: "dp.desktop.prefs.v1", storage },
  ),
);
