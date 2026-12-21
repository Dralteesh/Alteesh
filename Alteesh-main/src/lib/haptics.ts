import * as Haptics from "expo-haptics";

/** اهتزاز خفيف موحّد للتفاعلات؛ لا يرمي خطأً أبدًا (مثلًا على أجهزة بلا محرّك اهتزاز) */
const safe = (fn: () => Promise<unknown>) => {
  try {
    void fn().catch(() => {});
  } catch {
    /* تجاهل */
  }
};

export const tap = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const select = () => safe(() => Haptics.selectionAsync());
export const success = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const warn = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
