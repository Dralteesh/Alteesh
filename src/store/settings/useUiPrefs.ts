import { create } from "zustand";
import { persist } from "zustand/middleware";
import { storage } from "@/lib/data/storage";
import { useHomeLayout, type HomeItem } from "@/store/settings/useHomeLayout";
import {
  CLINIC_TABS,
  DENSITIES,
  START_PAGES,
  applyHomePreset,
  defaultClinicCards,
  moveCard,
  normalizeClinicCards,
  pickEnum,
  presetById,
  presetClinicCards,
  type ClinicCardId,
  type ClinicCardPref,
  type ClinicTab,
  type Density,
  type PresetId,
  type StartPage,
} from "@/lib/theme/uiPrefs";
import { sanitizeCardColors, type CardColors } from "@/lib/theme/cardColors";
import { normalizeTheme, type ThemeId } from "@/lib/theme/themePalettes";

/** لقطة ما قبل تطبيق النمط، للتراجع عنه */
type Snapshot = { home: HomeItem[]; startPage: StartPage; clinicTab: ClinicTab; clinicCards: ClinicCardPref[]; presetId: PresetId | null };

type State = {
  density: Density;
  /** وضع «أثناء الكرسي»: أزرار أكبر ونص أقل في «على الكرسي الآن» وإنهاء الزيارة */
  chairMode: boolean;
  /** ألوان الأنواع (تقويم، زرع...) في «اليوم» والتقويم وقائمة المرضى؛ اختيارية ومطفأة افتراضيًا */
  typeColors: boolean;
  /** ثيم الألوان الفاتح (5.8) */
  theme: ThemeId;
  cardColors: CardColors;
  setCardColors: (c: CardColors) => void;
  startPage: StartPage;
  clinicTab: ClinicTab;
  clinicCards: ClinicCardPref[];
  presetId: PresetId | null;
  undo: Snapshot | null;
  setTheme: (t: ThemeId) => void;
  setDensity: (d: Density) => void;
  setChairMode: (v: boolean) => void;
  setTypeColors: (v: boolean) => void;
  setStartPage: (p: StartPage) => void;
  setClinicTab: (t: ClinicTab) => void;
  moveClinicCard: (id: ClinicCardId, dir: -1 | 1) => void;
  toggleClinicCard: (id: ClinicCardId) => void;
  applyPreset: (id: PresetId) => void;
  undoPreset: () => void;
  reset: () => void;
};

const initial = () => ({ density: "comfortable" as Density, chairMode: false, typeColors: false, theme: "default" as ThemeId, cardColors: {} as CardColors, startPage: "home" as StartPage, clinicTab: "day" as ClinicTab, clinicCards: defaultClinicCards(), presetId: null as PresetId | null });

export const useUiPrefs = create<State>()(
  persist(
    (set, get) => ({
      ...initial(),
      undo: null,
      // تعديل يدوي بعد النمط: لا يعود «نمطًا» نظيفًا فنمسح علامته
      setDensity: (density) => set({ density }),
      setChairMode: (chairMode) => set({ chairMode }),
      setTypeColors: (typeColors) => set({ typeColors }),
      setTheme: (theme) => set({ theme }),
      setCardColors: (cardColors) => set({ cardColors }),
      setStartPage: (startPage) => set({ startPage, presetId: null }),
      setClinicTab: (clinicTab) => set({ clinicTab, presetId: null }),
      moveClinicCard: (id, dir) => set((s) => ({ clinicCards: moveCard(s.clinicCards, id, dir), presetId: null })),
      toggleClinicCard: (id) => set((s) => ({ clinicCards: s.clinicCards.map((c) => (c.id === id ? { ...c, hidden: !c.hidden } : c)), presetId: null })),
      applyPreset: (id) => {
        const p = presetById(id);
        if (!p) return;
        const s = get();
        const home = useHomeLayout.getState().items;
        set({
          undo: { home, startPage: s.startPage, clinicTab: s.clinicTab, clinicCards: s.clinicCards, presetId: s.presetId },
          presetId: p.id,
          startPage: p.startPage,
          clinicTab: p.clinicTab,
          clinicCards: presetClinicCards(p),
        });
        useHomeLayout.getState().apply(applyHomePreset(home, p));
      },
      undoPreset: () => {
        const u = get().undo;
        if (!u) return;
        useHomeLayout.getState().apply(u.home);
        set({ startPage: u.startPage, clinicTab: u.clinicTab, clinicCards: u.clinicCards, presetId: u.presetId, undo: null });
      },
      reset: () => {
        useHomeLayout.getState().reset();
        set({ ...initial(), undo: null });
      },
    }),
    {
      name: "dp.uiprefs.v1",
      storage,
      partialize: (s) => ({ density: s.density, chairMode: s.chairMode, typeColors: s.typeColors, theme: s.theme, cardColors: s.cardColors, startPage: s.startPage, clinicTab: s.clinicTab, clinicCards: s.clinicCards, presetId: s.presetId, undo: s.undo }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          density: pickEnum(p.density, DENSITIES, "comfortable"),
          chairMode: p.chairMode === true,
          typeColors: p.typeColors === true,
          theme: normalizeTheme(p.theme),
          cardColors: sanitizeCardColors(p.cardColors),
          startPage: pickEnum(p.startPage, START_PAGES, "home"),
          clinicTab: pickEnum(p.clinicTab, CLINIC_TABS, "day"),
          clinicCards: normalizeClinicCards(p.clinicCards),
          presetId: presetById(p.presetId)?.id ?? null,
          undo: p.undo && Array.isArray(p.undo.home) ? p.undo : null,
        };
      },
    },
  ),
);
